"""How whoever digs the graves brings what marks them: they leave their spade standing in the earth, a cross goes over the shoulder and is pushed into the earth, a stone is hugged in both arms, too heavy for more than short steps, and rocked into its place. Taking any of them up is setting it up, played backwards."""
from dataclasses import replace
from typing import Any

import numpy as np

from graveside import spade
from motion import Moment, Move, Way

BEFORE = 0.56
"""How far before the middle between the feet it is set up, in metres: whoever bends over it has their head behind it."""
ON_THE_SHOULDER = 0.30
"""How far over the ground the place is that a cross goes by in the hand (its own grip), once it stands, in metres."""
AT_ITS_EDGES = 0.35
"""How far from a stone's middle the hands hold its edges, in metres."""
STONE, BOARD = 0.66, 0.94
"""How far over its foot they hold a stone, and a board: that is taller, and is held higher up so that its top stays under the chin, in metres."""
UPRIGHT = {"along": (0, 1, 0), "up": (0, 0, -1)}
"""Its front looks ahead: whoever sets it up stands behind it."""
LETS_GO = {"right_on": 0, "left_on": 0}

SPADE_BESIDE = (-0.24, 0.40)
"""Where the spade is left standing: how far to the left of the body's middle, and ahead of it, in metres."""


def upright(at: float, end: float, lean: float, sinks: float, **more: Any) -> Moment:
    """The spade upright beside the feet, the end of its blade so high over the ground, both hands high up its shaft."""
    aside, ahead = SPADE_BESIDE
    return spade(at, (aside, end, ahead), (0, -1, 0), (0, 0, -1), higher=0.37, hips=(0, -sinks, 0), hips_turn=(0, lean * 0.5, 0), chest=(-6, lean * 0.5, 0), head=(0, 6, 0), **more)


IN_THE_EARTH = -0.20
SPADE_LEFT = (
    upright(0, 0.10, 2, 0.01),
    upright(0.32, 0.26, 0, 0.0),
    upright(0.55, -0.09, 16, 0.08),
    upright(0.72, -0.09, 14, 0.07),
    upright(1.00, IN_THE_EARTH, 26, 0.13),
    upright(1.20, IN_THE_EARTH, 20, 0.09),
    upright(1.60, IN_THE_EARTH, 0, 0.0, **LETS_GO),
)

SHOULDERED = Moment(0, grip=(-0.24, -0.01, 0.36), along=(-0.10, 0.30, -0.95), up=(1, 0, 0), left=0.20, left_on=0, chest=(0, 4, 0), head=(8, 0, -10))
"""Lying on the right shoulder, held before it by one hand, its arms up and down beside the head."""
HANDS = {"slide": 0.46, "left": 0.72}
"""How far up a cross the hands are as it is set up: one right under its arms, one at its top."""
WIDE = {"left_foot": (0.06, 0, 0.04), "right_foot": (-0.06, 0, -0.14), "feet_turn": (14, -14)}


def planted(at: float, over: float, lean: float, sinks: float) -> Moment:
    """A cross standing before the feet, so far over where it is to be, pushed down by a back that leans so far and hips that sink."""
    height = ON_THE_SHOULDER + HANDS["slide"] + over
    return Moment(at, grip=(0, height, BEFORE), **UPRIGHT, **HANDS, from_ground=1, hips=(0, -1.6 * sinks, -0.08), hips_turn=(0, lean * 0.45, 0), chest=(0, lean * 0.45, 0), head=(0, -lean * 0.3, 0), **WIDE)


CROSS_SET = (
    SHOULDERED,
    replace(SHOULDERED, at=0.45, grip=(-0.32, -0.02, 0.44), along=(-0.36, 0.88, -0.30), up=(0.94, 0, -0.34), slide=0.10, hips=(0, -0.02, 0), **WIDE),
    Moment(1.05, grip=(-0.04, -0.14, 0.50), **UPRIGHT, **HANDS, hips=(0, -0.05, -0.06), chest=(0, 4, 0), head=(0, -4, 0), **WIDE),
    planted(1.75, 0.17, 26, 0.10),
    planted(1.95, 0.18, 22, 0.08),
    planted(2.20, 0.10, 34, 0.16),
    planted(2.45, 0.10, 28, 0.11),
    planted(2.72, 0.05, 36, 0.19),
    planted(2.95, 0.05, 32, 0.13),
    planted(3.25, 0.00, 36, 0.22),
    planted(3.55, 0.00, 30, 0.17),
    replace(planted(4.20, 0.00, 0, 0.0), **LETS_GO, **{name: (0, 0, 0) for name in ("hips", "left_foot", "right_foot")}, feet_turn=(0, 0)),
)


def edges(at: float, foot: Way, high: float, tilt: float = 0.0, lean: float = 0.0, wide: float = AT_ITS_EDGES, **body: Any) -> Moment:
    """A stone, or whatever else is so wide from its middle to its edges, held by both of these so high over its foot, which is here, tipped to the left and toward the chest, in degrees."""
    aside, back = np.radians((tilt, lean))
    up = np.array((np.sin(aside), np.cos(aside) * np.cos(back), -np.cos(aside) * np.sin(back)))
    front = np.array((0, np.sin(back), np.cos(back)))
    left = np.cross(up, front)
    right_hand, left_hand = (tuple((np.array(foot) + up * high + side * wide * left).tolist()) for side in (-1, 1))
    along = tuple(up.tolist())
    return Moment(at, grip=right_hand, along=along, up=tuple((-front).tolist()), left_at=left_hand, left_along=along, **body)


HANG = -0.47
"""How far under the middle between the shoulders the hands are that hold it to the chest, in metres."""
STANCE = {"left_foot": (0.10, 0, -0.02), "right_foot": (-0.10, 0, -0.06), "feet_turn": (16, -16)}
ON_THE_GROUND = (0, 0, BEFORE)


def hugged(high: float) -> Moment:
    """Held to the chest, its foot before the thighs, the back leaning against its weight."""
    return edges(0, (0, HANG - high, 0.48), high, lean=6, hips=(0, -0.05, 0), hips_turn=(0, -4, 0), chest=(2, -8, 0), head=(24, -18, 0))


def set_down(high: float) -> tuple[Moment, ...]:
    """Let down to the ground, rocked into its place and let go, by hands so high over its foot: the lower they are, the more whoever does it stoops."""
    stoops = (1.3 - high) / 0.75

    def stooped(share: float = 1.0) -> dict:
        much = share * stoops
        return {"from_ground": 1, "hips": (0, -0.36 * much, -0.10 * share), "hips_turn": (0, 18 * much, 0), "chest": (8 * share, 18 * much, 0), "head": (0, -20 * much, 0), **STANCE}

    def rocked(at: float, foot: Way, tilt: float) -> Moment:
        return edges(at, foot, high, tilt=tilt, **stooped())

    return (
        hugged(high),
        replace(edges(0.55, (0, HANG - high - 0.03, 0.48), high, lean=6), hips=(0, -0.13, -0.07), hips_turn=(0, 0, 0), chest=(6, -4, 0), head=(12, -14, 0), **STANCE),
        edges(1.10, (0, 0.20, BEFORE + 0.01), high, lean=2, **stooped(0.6)),
        edges(1.60, (0, 0.03, BEFORE), high, **stooped(0.9)),
        rocked(1.85, ON_THE_GROUND, 0),
        rocked(2.20, (0.02, 0.02, BEFORE - 0.02), 5),
        rocked(2.55, (-0.02, 0.02, BEFORE + 0.01), -5),
        rocked(2.85, (0.01, 0.01, BEFORE), 3),
        rocked(3.10, ON_THE_GROUND, 0),
        edges(3.40, ON_THE_GROUND, high, **stooped(0.9)),
        replace(edges(4.40, (0, HANG - high, BEFORE), high), **LETS_GO),
    )


def in_both_arms(name: str, high: float) -> dict[str, Move]:
    """The moves of whoever bears something so tall in both arms."""
    held = {"one_hand": True, "follows": 0, "blade": False}
    return {
        name: Move((hugged(high),), "idle", **held),
        f"{name}-walk": Move((hugged(high),), "walk", stride=0.6, **held),
        f"{name}-set": Move(set_down(high), "idle", seconds=4.4, still=True, loops=False, keeps_head=0.4, **held),
    }


MOVES = {
    "leave-spade": Move(SPADE_LEFT, "idle", seconds=1.6, still=True, follows=0, loops=False, keeps_head=0.4, blade=False),
    "shoulder": Move((SHOULDERED,), "idle", follows=0, blade=False),
    "shoulder-walk": Move((SHOULDERED,), "walk", follows=0, blade=False),
    "shoulder-set": Move(CROSS_SET, "idle", seconds=4.2, still=True, follows=0, loops=False, keeps_head=0.4, blade=False),
}
MOVES |= in_both_arms("hug", STONE) | in_both_arms("hug-board", BOARD)
