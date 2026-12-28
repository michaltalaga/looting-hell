"""How a building goes up, told by the parts it is made of."""
from collections.abc import Sequence
from pathlib import Path

import numpy as np
import pytest

from camp_model import Model
from glb import Glb, GlbWriter
from part import Part, moved, panel, pole
from raising import Piece, counted, pieces_of, staying, turns
from timber import beam

FOUNDATION = panel([(-1, -1), (1, -1), (1, 1), (-1, 1)], 0.2, "masonry", at=(0, 0, 0.1))
POST = beam((0, 0, 0.2), (0, 0, 2.2), 0.15, 0.15)
BOARD = beam((-0.5, -0.1, 1), (0.5, -0.1, 1), 0.2, 0.03, face=(0, -1, 0))
LANTERN = pole([(0, -0.15, 1.12), (0, -0.15, 1.3)], (0.06, 0.06), "iron")
FLAME = pole([(0, -0.15, 1.15), (0, -0.15, 1.2)], (0.02, 0.02), "flame")
HUT = (FLAME, LANTERN, BOARD, POST, FOUNDATION)
"""Told from the last thing to the first, so that the order can only come of what they are."""


def ways(pieces: Sequence[Piece]) -> list[str]:
    return [piece.way for piece in pieces]


def model_of(parts: Sequence[Part], path: Path) -> Model:
    """A model with these parts in it, one after another, as the scenery's scripts write them: y up, z to the front."""
    points = np.concatenate([part.points for part in parts]).astype(np.float32)
    starts = np.cumsum([0, *(len(part.points) for part in parts)])
    corners = [(start + face[0], start + one, start + other) for start, part in zip(starts, parts) for face in part.faces for one, other in zip(face[1:], face[2:])]
    x, y, z = points.T
    writer = GlbWriter()
    places = writer.add(np.stack([x, z, -y], -1), bounds=True)
    writer.json |= {"nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": {"POSITION": places}, "indices": writer.add(np.array(corners, np.uint16).ravel())}]}]}
    writer.write(path)
    return Model(path)


def test_each_thing_goes_up_in_its_own_way() -> None:
    assert ways(pieces_of(HUT)) == ["kindle", "set", "knock", "stand", "rise"]


def test_what_bears_others_goes_up_before_them_and_fires_last() -> None:
    pieces = pieces_of(HUT)
    due = turns(pieces)
    assert [pieces[index].way for index in sorted(due, key=lambda index: due[index])] == ["rise", "stand", "knock", "set", "kindle"]
    assert min(due.values()) == 0
    assert max(due.values()) < 1


def test_a_small_thing_waits_for_what_it_stands_on() -> None:
    keg, jug = pole([(2, 0, 0), (2, 0, 0.5)], (0.2, 0.2), "wood"), pole([(2, 0, 0.5), (2, 0, 0.7)], (0.05, 0.05), "clay")
    jugs, *_, kegs = pieces_of([jug, POST, keg])
    # What lies about on the ground comes after the building, and so later than what else is as low as the jug.
    assert jugs.held_by == [kegs]
    assert jugs.turn > kegs.turn


def test_small_things_that_touch_are_one() -> None:
    keg = pole([(2, 0, 0), (2, 0, 0.5)], (0.2, 0.2), "wood")
    hoop, elsewhere = moved(LANTERN, (2, 0.35, -1)), moved(keg, (0, 3, 0))
    assert [len(piece.parts) for piece in pieces_of([keg, hoop, elsewhere])] == [2, 1]


def test_every_corner_of_a_model_is_of_one_piece(tmp_path: Path) -> None:
    model = model_of(HUT, tmp_path / "hut.glb")
    pieces = counted(model, pieces_of(HUT))
    assert ways(pieces) == ["kindle", "set", "knock", "stand", "rise"]
    assert sum(piece.corners for piece in pieces) == len(model.corners)
    assert [piece.corners for piece in pieces] == [len(part.points) for part in HUT]


def test_a_model_made_of_other_parts_is_refused(tmp_path: Path) -> None:
    model = model_of(HUT, tmp_path / "hut.glb")
    with pytest.raises(ValueError):
        counted(model, pieces_of([moved(part, (0.5, 0, 0)) for part in HUT]))


def test_what_stood_at_the_level_below_stays_where_something_holds_it() -> None:
    old = pieces_of(HUT)
    grown = pieces_of([moved(FOUNDATION, (0.3, 0, 0)), moved(POST, (0.3, 0, 0)), moved(BOARD, (0.3, 0, 0))])
    stayed = staying(grown, old)
    assert {ways(grown)[index]: ways(old)[number] for index, (number, _, _) in stayed.items()} == {"rise": "rise", "stand": "stand", "knock": "knock"}
    assert all(by == pytest.approx([0.3, 0, 0], abs=1e-5) and larger == pytest.approx(1) for _, by, larger in stayed.values())
    # With the ground and the post new, the board would hang in the air: it goes up again as well.
    assert not staying(pieces_of([BOARD]), old)


def test_a_note_is_written_into_a_model_and_taken_out(tmp_path: Path) -> None:
    path = tmp_path / "hut.glb"
    before = model_of(HUT, path).corners
    Model(path).note("raising", [["rise", 8, 0]])
    assert Glb(path).json["nodes"][0]["extras"] == {"raising": [["rise", 8, 0]]}
    assert np.array_equal(Model(path).corners, before)
    Model(path).note("raising", None)
    assert Glb(path).json["nodes"][0]["extras"] == {}
