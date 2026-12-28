"""Moves with something in the hands, made on the wardrobe's own bodies."""
from pathlib import Path

import numpy as np
import pytest

import bow
import make
from body import SOCKETS, Body, Pose
from glb import Glb
from make import MOVES
from motion import PUT_AWAY, played

LIBRARIES = Path(__file__).parents[4] / "game" / "public" / "models" / "wardrobe"
CLOSE = 0.02
"""How far the middle of a closed hand may be from what it holds, in metres."""
RIGHT, LEFT = SOCKETS


@pytest.fixture(scope="module", params=["woman", "man", "skeleton"])
def body(request: pytest.FixtureRequest) -> Body:
    return Body(Glb(LIBRARIES / request.param / "clips.glb"))


def off_the_handle(pose: Pose, side: str) -> np.ndarray:
    """How far the middle of a closed hand is in each frame from the line that the thing in the right one lies along."""
    hand, wrist = pose.place(f"hand_{side}")
    socket, grip = pose.place(RIGHT)
    off = wrist + hand @ pose.body.moves[pose.body.at(f"socket_hand_{side}")] - grip
    along = socket[..., 1]
    return np.linalg.norm(off - (off * along).sum(-1, keepdims=True) * along, axis=-1)


@pytest.mark.parametrize("name", ["gun-walk", "crossbow-walk", "pole-walk", "greatsword-attack"])
def test_both_hands_stay_on_what_is_held_in_both(body: Body, name: str) -> None:
    _, pose, off = played(body, MOVES[name])
    assert max(off_the_handle(pose, side).max() for side in "rl") < CLOSE
    assert off < CLOSE


def test_what_is_held_in_one_hand_stays_in_it(body: Body) -> None:
    _, pose, _ = played(body, MOVES["one-hand-chop"])
    assert off_the_handle(pose, "r").max() < CLOSE


def test_an_arrow_is_seen_from_the_quiver_to_the_shot(body: Body) -> None:
    times, pose, _ = played(body, MOVES["bow-shoot"])
    _, arrow = pose.place(LEFT)
    seen = np.linalg.norm(arrow - PUT_AWAY, axis=-1) > 1
    assert np.array_equal(seen, (times >= bow.TAKEN) & (times < bow.SHOT))
    hand, wrist = pose.place("hand_r")
    fist = wrist + hand @ body.moves[body.at(RIGHT)]
    assert np.linalg.norm(arrow - fist, axis=-1)[seen].max() < 0.1


def test_a_move_that_goes_round_ends_as_it_begins(body: Body) -> None:
    _, pose, _ = played(body, MOVES["gun-walk"])
    spots = pose.places()[1]
    assert np.abs(spots[0] - spots[-1]).max() < CLOSE


def test_the_feet_stay_where_they_stand(body: Body) -> None:
    move = MOVES["one-hand-stab"]
    times, pose, _ = played(body, move)
    _, foot = pose.place("foot_r")
    planted = (times > move.moments[1].at) & (times < move.moments[-2].at)
    assert np.ptp(foot[planted], axis=0).max() < CLOSE


def test_made_again_a_library_holds_each_move_once(body: Body, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    before = [clip["name"] for clip in body.library.json["animations"]]
    name = "one-hand-stab"
    monkeypatch.setattr(make, "MOVES", {name: MOVES[name], "new": MOVES[name]})
    make.with_moves(body.library).write(tmp_path / "clips.glb")
    after = [clip["name"] for clip in Glb(tmp_path / "clips.glb").json["animations"]]
    assert sorted(after) == sorted([*before, "new"])
