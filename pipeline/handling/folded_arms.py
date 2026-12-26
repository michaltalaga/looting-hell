"""Standing with the arms folded, the weight on one leg: the right forearm lies on the chest, its hand under the other
arm, and the left one over it, its hand on the right upper arm. Both are told by the way each part of an arm points, so
that arms of any length fold alike; the game then lays them on whatever body and clothes are there."""
from dataclasses import dataclass, replace

import numpy as np

from body import Body, Pose
from limbs import bent, folded, hinge, lengths, turn_arm
from motion import ARM, Moment, Move, arm_of, bodily
from standing import ON_ONE_LEG, SECONDS, SUNK
from turns import across, frame, share_of, unit

Way = tuple[float, float, float]
"""To the figure's left, up and ahead, as its chest faces."""


@dataclass(frozen=True)
class Folded:
    """How one arm is folded."""

    wrist: Way
    """Where the wrist is, from the middle between the shoulders, in metres, for an arm as long as `ARM`."""
    elbow: Way
    """Which way the elbow points, off the straight line from shoulder to wrist."""
    fingers: Way
    palm: Way
    """Which way the fingers point, and which way the palm faces."""
    curled: float
    """How far the fingers are closed, from stretched out (0) to a fist (1)."""


UNDER = Folded(wrist=(0.05, -0.125, 0.235), elbow=(-0.6, -0.8, 0.0), fingers=(0.78, -0.06, -0.62), palm=(-0.62, 0.0, -0.78), curled=0.35)
"""The right arm, next to the chest."""
OVER = Folded(wrist=(-0.06, -0.135, 0.345), elbow=(0.7, -0.7, 0.0), fingers=(-0.80, 0.20, -0.56), palm=(-0.58, -0.10, -0.80), curled=0.30)
"""The left arm, over the other."""
FINGERS = tuple(f"{finger}_0{joint}" for finger in ("thumb", "index", "middle", "ring", "pinky") for joint in (1, 2, 3))

FREE = Moment(0, grip=(0, 0, 0), along=(0, 0, 1), up=(0, 1, 0))
STANDS = Move(
    (
        replace(FREE, **ON_ONE_LEG | {"chest": (-9, -2, -9)}),
        replace(FREE, at=SECONDS * 0.5, **SUNK | {"chest": (-8, 1, -8), "head": (6, 3, 3)}),
    ),
    "idle",
    seconds=SECONDS,
    keeps_head=0.8,
)


def arms_folded(body: Body) -> tuple[np.ndarray, Pose]:
    """The move on this body: its times, and its pose at each."""
    times, _, pose, _ = bodily(body, STANDS, SECONDS)
    chest = body.at("spine_03")
    facing = pose.places()[0][:, chest] @ Pose(body, body.turns[None], body.moves[None]).places()[0][0, chest].T
    fists = body.posed("idle", np.zeros(1)).turns[0]
    spots = pose.places()[1]
    shoulders = {side: spots[:, body.at(f"upperarm_{side}")] for side in ("r", "l")}
    middle, size = (shoulders["r"] + shoulders["l"]) / 2, arm_of(body) / ARM
    for side, arm in (("r", UNDER), ("l", OVER)):
        turned = lambda way: facing @ np.array(way, float)
        start, wrist = shoulders[side], middle + turned(arm.wrist) * size
        elbow, reached = folded(start, wrist, across(turned(arm.elbow), unit(wrist - start)), *lengths(body, f"lowerarm_{side}", f"hand_{side}"))
        upper, lower = bent(start, elbow, reached, hinge(body, f"lowerarm_{side}", f"hand_{side}"))
        turn_arm(pose, side, upper, lower, frame(turned(arm.fingers), turned(arm.palm)) @ hand_at_rest(body, side).T)
        for finger in FINGERS:
            place = body.at(f"{finger}_{side}")
            pose.turns[:, place] = body.turns[place] @ share_of((body.turns[place].T @ fists[place])[None], arm.curled)
    return times, pose


def hand_at_rest(body: Body, side: str) -> np.ndarray:
    """Which way a hand's fingers point and its palm faces, in the hand's own axes."""
    fingers, hollow = body.moves[body.at(f"middle_01_{side}")], body.moves[body.at(f"socket_hand_{side}")]
    return frame(fingers, across(hollow, unit(fingers)))
