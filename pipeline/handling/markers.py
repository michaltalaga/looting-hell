"""How whoever digs the graves brings what marks them: they leave their spade standing in the earth, a cross goes over the shoulder and is pushed into the earth, a stone is hugged in both arms, too heavy for more than short steps, and rocked into its place. Taking any of them up is setting it up, played backwards."""
from dataclasses import replace

import numpy as np

from graveside import spade
from motion import Moment, Move, Way

BEFORE = 0.50
"""How far before the middle between the feet it is set up, in metres."""
ON_THE_SHOULDER = 0.30
"""How far over the ground the place is that a cross goes by in the hand (its own grip), once it stands, in metres."""
UNDER_THE_ARMS = (0.35, 0.55)
"""How far from a stone's middle the hands hold its edges, and how far over its foot, in metres."""
UPRIGHT = {"along": (0, 1, 0), "up": (0, 0, -1)}
"""Its front looks ahead: whoever sets it up stands behind it."""
LETS_GO = {"right_on": 0, "left_on": 0}

SPADE_BESIDE = (-0.24, 0.40)
"""Where the spade is left standing: how far to the left of the body's middle, and ahead of it, in metres."""


def upright(at: float, end: float, lean: float, sinks: float, **more: object) -> Moment:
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

SHOULDERED = Moment(0, grip=(-0.20, -0.01, 0.36), along=(0, 0.30, -0.95), up=(1, 0, 0), left=0.20, left_on=0, chest=(0, 4, 0), head=(4, 0, 0))
"""Lying on the right shoulder, held before it by one hand, its arms up and down beside the head."""
HANDS = {"slide": 0.46, "left": 0.72}
"""How far up a cross the hands are as it is set up: one right under its arms, one at its top."""
WIDE = {"left_foot": (0.06, 0, 0.04), "right_foot": (-0.06, 0, -0.14), "feet_turn": (14, -14)}


def planted(at: float, over: float, lean: float, sinks: float) -> Moment:
    """A cross standing before the feet, so far over where it is to be, pushed down by a back that leans so far and hips that sink."""
    height = ON_THE_SHOULDER + HANDS["slide"] + over
    return Moment(at, grip=(0, height, BEFORE), **UPRIGHT, **HANDS, from_ground=1, hips=(0, -sinks, -0.06), hips_turn=(0, lean * 0.5, 0), chest=(0, lean * 0.6, 0), head=(0, -lean * 0.3, 0), **WIDE)


CROSS_SET = (
    SHOULDERED,
    replace(SHOULDERED, at=0.45, grip=(-0.14, 0.00, 0.40), along=(0.05, 0.62, -0.78), up=(0.94, 0, -0.34), slide=0.10, hips=(0, -0.02, 0), **WIDE),
    Moment(1.05, grip=(-0.04, -0.12, 0.38), **UPRIGHT, **HANDS, hips=(0, -0.05, -0.02), chest=(0, 6, 0), head=(0, 2, 0), **WIDE),
    planted(1.75, 0.17, 26, 0.10),
    planted(1.95, 0.18, 22, 0.08),
    planted(2.20, 0.10, 34, 0.16),
    planted(2.45, 0.10, 28, 0.11),
    planted(2.72, 0.05, 40, 0.19),
    planted(2.95, 0.05, 32, 0.13),
    planted(3.25, 0.00, 44, 0.22),
    planted(3.55, 0.00, 38, 0.17),
    replace(planted(4.20, 0.00, 0, 0.0), **LETS_GO, **{name: (0, 0, 0) for name in ("hips", "left_foot", "right_foot")}, feet_turn=(0, 0)),
)


def edges(at: float, foot: Way, tilt: float = 0.0, lean: float = 0.0, **body: object) -> Moment:
    """A stone held by both its edges, its foot here, tipped to the left and toward the chest, in degrees."""
    aside, back = np.radians((tilt, lean))
    up = np.array((np.sin(aside), np.cos(aside) * np.cos(back), -np.cos(aside) * np.sin(back)))
    front = np.array((0, np.sin(back), np.cos(back)))
    left = np.cross(up, front)
    wide, high = UNDER_THE_ARMS
    right_hand, left_hand = (tuple((np.array(foot) + up * high + side * wide * left).tolist()) for side in (-1, 1))
    along = tuple(up.tolist())
    return Moment(at, grip=right_hand, along=along, up=tuple((-front).tolist()), left_at=left_hand, left_along=along, **body)


HUGGED = edges(0, (0, -1.00, 0.49), lean=15, hips=(0, -0.05, 0), hips_turn=(0, -4, 0), chest=(0, -9, 0), head=(0, 8, 0))
"""Held to the chest, its foot before the thighs, the back leaning against its weight."""
STANCE = {"left_foot": (0.10, 0, -0.02), "right_foot": (-0.10, 0, -0.06), "feet_turn": (16, -16)}
STOOPED = {"from_ground": 1, "hips": (0, -0.33, -0.16), "hips_turn": (0, 24, 0), "chest": (0, 30, 0), "head": (0, -14, 0), **STANCE}
ON_THE_GROUND = (0, 0, BEFORE)

STONE_SET = (
    HUGGED,
    replace(edges(0.55, (0, -1.03, 0.48), lean=12), hips=(0, -0.13, -0.05), hips_turn=(0, 4, 0), chest=(0, 4, 0), head=(0, 2, 0), **STANCE),
    edges(1.10, (0, 0.24, BEFORE), lean=7, **{**STOOPED, "hips": (0, -0.24, -0.11), "hips_turn": (0, 15, 0), "chest": (0, 17, 0)}),
    edges(1.60, (0, 0.03, BEFORE), lean=3, **STOOPED),
    edges(1.85, ON_THE_GROUND, **STOOPED),
    edges(2.20, (0.02, 0.02, BEFORE - 0.02), tilt=5, **STOOPED),
    edges(2.55, (-0.02, 0.02, BEFORE + 0.01), tilt=-5, **STOOPED),
    edges(2.85, (0.01, 0.01, BEFORE), tilt=3, **STOOPED),
    edges(3.10, ON_THE_GROUND, **STOOPED),
    edges(3.40, ON_THE_GROUND, **{**STOOPED, "hips": (0, -0.30, -0.14)}),
    replace(edges(4.40, (0, -0.90, BEFORE)), **LETS_GO),
)

MOVES = {
    "leave-spade": Move(SPADE_LEFT, "idle", seconds=1.6, still=True, follows=0, loops=False, keeps_head=0.4, blade=False),
    "shoulder": Move((SHOULDERED,), "idle", follows=0, blade=False),
    "shoulder-walk": Move((SHOULDERED,), "walk", follows=0, blade=False),
    "shoulder-set": Move(CROSS_SET, "idle", seconds=4.2, still=True, follows=0, loops=False, keeps_head=0.4, blade=False),
    "hug": Move((HUGGED,), "idle", one_hand=True, follows=0, blade=False),
    "hug-walk": Move((HUGGED,), "walk", one_hand=True, follows=0, blade=False, stride=0.6),
    "hug-set": Move(STONE_SET, "idle", seconds=4.4, still=True, one_hand=True, follows=0, loops=False, keeps_head=0.4, blade=False),
}
