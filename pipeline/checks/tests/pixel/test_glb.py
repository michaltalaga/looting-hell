"""A model written is the model read."""
from pathlib import Path

import numpy as np
import pytest

from glb import Glb, GlbWriter
from moves import write_clip

BONES = [{"name": "root", "children": [1]}, {"name": "pelvis", "children": [2]}, {"name": "head"}]


@pytest.fixture
def path(tmp_path: Path) -> Path:
    return tmp_path / "model.glb"


def test_numbers_come_back_as_they_were(path: Path) -> None:
    writer = GlbWriter()
    places = np.array([[0, 1, 2], [3, 4, 5.5]], np.float32)
    # Three bytes and three small numbers: what follows them has to begin at a whole four again.
    bones, faces, times = np.array([7, 8, 9], np.uint8), np.array([0, 1, 2], np.uint16), np.array([0, 0.5], np.float32)
    numbers = [writer.add(bones), writer.add(faces), writer.add(places, bounds=True), writer.add_key(times, bounds=True), writer.add_key(places)]
    writer.write(path)
    model = Glb(path)
    read = [model.array(number) for number in numbers]
    for written, there in zip((bones, faces, places, times, places), read):
        assert np.array_equal(there.reshape(written.shape), written)
    assert model.json["accessors"][numbers[2]]["min"] == [0, 1, 2]


def test_everything_begins_at_a_whole_four(path: Path) -> None:
    writer = GlbWriter()
    for size in (1, 2, 3, 5):
        writer.add(np.zeros(size, np.uint8))
    writer.add_key(np.zeros(3, np.float32))
    writer.write(path)
    assert path.stat().st_size % 4 == 0
    assert all(view["byteOffset"] % 4 == 0 for view in Glb(path).json["bufferViews"])


def test_shares_written_small_come_back_as_shares(path: Path) -> None:
    writer = GlbWriter()
    number = writer.add(np.array([[255, 0, 0, 0], [51, 204, 0, 0]], np.uint8), normalised=True)
    writer.write(path)
    assert Glb(path).array(number) == pytest.approx(np.array([[1, 0, 0, 0], [0.2, 0.8, 0, 0]]))


def test_a_picture_of_few_colours_keeps_them(path: Path) -> None:
    picture = np.zeros((4, 4, 3), np.uint8)
    picture[:2] = (200, 30, 10)
    writer = GlbWriter()
    writer.add_picture(picture)
    writer.write(path)
    assert np.array_equal(Glb(path).picture(), picture)


def test_a_move_comes_back_with_the_bones_it_turns(path: Path) -> None:
    times = np.linspace(0, 1, 5)
    half = np.radians(np.linspace(0, 80, 5)) / 2
    turning = np.stack([np.sin(half), 0 * half, 0 * half, np.cos(half)], -1)
    walking = np.linspace((0, 0, 0), (0, 0, 2), 5)
    keys = {("head", "rotation"): (times, turning), ("pelvis", "translation"): (times, walking), ("head", "translation"): (times, walking), ("nobody", "rotation"): (times, turning)}
    writer = GlbWriter()
    writer.json |= {"nodes": BONES, "animations": []}
    writer.json["animations"].append(write_clip(writer, "nod", keys, BONES, 2.0))
    writer.write(path)
    nod = Glb(path).clip("nod")
    # A bone keeps its length, so only the hips go anywhere, and a bone the model lacks is passed over.
    assert set(nod) == {("head", "rotation"), ("pelvis", "translation")}
    when, turns = nod[("head", "rotation")]
    assert when[-1] == pytest.approx(2)
    assert turns[-1] == pytest.approx(turning[-1], abs=1e-3)
    assert nod[("pelvis", "translation")][1][-1] == pytest.approx(walking[-1])
