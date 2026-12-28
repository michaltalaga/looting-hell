"""What people of the camp do about their work, over and over and without leaving their spot: see to somebody in a bed, stir
a cauldron, saw at a table, rummage in a chest or a tub, reach up to a line, count coins, look out and pray. Heights and
ways are counted from between the feet, so that whoever does it reaches what stands there, however tall they are."""
from dataclasses import replace
from typing import Any

import numpy as np

from motion import Moment, Move, Way
from pole import HELD, STOOD

PALM_DOWN = {"r": (1.0, 0.1, 0.25), "l": (-0.9, 0.1, 0.42)}
"""Which way a hand's thumb is when its palm faces the ground, a little ahead as arms come in from the sides."""


def hands(at: float, right: Way, left: Way, right_thumb: Way = PALM_DOWN["r"], left_thumb: Way = PALM_DOWN["l"], **body: Any) -> Moment:
    """Both hands empty, each here, its thumb pointing that way."""
    side = np.cross(right_thumb, (0, 0, 1)) if abs(right_thumb[1]) > 0.7 else np.array((0, 1, 0))
    return Moment(at, grip=right, along=right_thumb, up=tuple(side.tolist()), left_at=left, left_along=left_thumb, from_ground=1, **body)


# ---------------------------------------------------------------------------------------------- on one knee by a bed
UPRIGHT = {"hips": (0, 0.03, 0.0), "chest": (0, -56, 0)}
"""The back straightened from how low the library's kneeling man is bent, in degrees."""
OVER_THEM = {"hips": (0, 0.04, 0.05), "chest": (0, -38, 0)}
WOUND: Way = (-0.02, 0.66, 0.66)
"""Where the bandage goes round, in metres."""
WOUND_ROUND = 0.10
ROUND_TAKES, ROUNDS = 1.1, 3


def wound_round(times: int) -> tuple[Moment, ...]:
    """The right hand goes round the limb that the left one holds up, so many times."""
    found = []
    for step in range(times * 4):
        turn = np.pi / 2 * step
        aside, high, ahead = WOUND
        right = (aside - 0.05 + 0.02 * np.sin(turn / 2), high + 0.02 + WOUND_ROUND * np.cos(turn), ahead - WOUND_ROUND * np.sin(turn))
        found.append(hands(step * ROUND_TAKES / 4, right, (aside + 0.13, high - 0.02, ahead - 0.02), right_thumb=(0.5, 0.6, 0.4), left_thumb=(-0.5, 0.6, 0.5), head=(0, 14 + 3 * np.sin(turn), 0), **OVER_THEM | {"chest": (4 * np.sin(turn), -38 + 2 * np.cos(turn), 0)}))
    return tuple(found)


TIED = ROUND_TAKES * ROUNDS


def dabs(at: float, right: Way, left: Way, **body: Any) -> Moment:
    return hands(at, right, left, right_thumb=(0.6, 0.55, 0.3), left_thumb=(-0.5, 0.6, 0.5), **body)


NURSED = (
    *wound_round(ROUNDS),
    dabs(TIED + 0.15, (-0.16, 0.80, 0.52), (0.14, 0.64, 0.64), head=(-4, 8, 0), **OVER_THEM),
    dabs(TIED + 0.45, (-0.22, 0.84, 0.46), (0.14, 0.66, 0.62), head=(-4, 6, 0), **UPRIGHT),
    dabs(TIED + 1.00, (-0.10, 0.66, 0.34), (0.16, 0.66, 0.60), head=(-34, 2, 0), **UPRIGHT),
    dabs(TIED + 2.10, (-0.10, 0.65, 0.35), (0.15, 0.67, 0.60), head=(-38, 6, 4), **UPRIGHT),
    dabs(TIED + 2.70, (-0.20, 0.70, 0.62), (0.12, 0.66, 0.60), head=(-20, 10, 0), **OVER_THEM),
    dabs(TIED + 2.95, (-0.21, 0.63, 0.66), (0.12, 0.66, 0.60), head=(-18, 12, 0), **OVER_THEM),
    dabs(TIED + 3.25, (-0.19, 0.71, 0.63), (0.12, 0.66, 0.60), head=(-18, 11, 0), **OVER_THEM),
    dabs(TIED + 3.50, (-0.18, 0.63, 0.68), (0.12, 0.66, 0.60), head=(-18, 12, 0), **OVER_THEM),
    dabs(TIED + 3.80, (-0.16, 0.71, 0.64), (0.12, 0.66, 0.60), head=(-14, 11, 0), **OVER_THEM),
    dabs(TIED + 4.05, (-0.15, 0.63, 0.66), (0.12, 0.66, 0.60), head=(-10, 12, 0), **OVER_THEM),
)

# ---------------------------------------------------------------------------------------------- on one knee, praying
CLASPED = hands(0, (-0.03, 0.85, 0.35), (0.02, 0.85, 0.37), right_thumb=(0.2, 0.5, -0.85), left_thumb=(-0.2, 0.5, -0.85), hips=(0, 0.03, 0.0), chest=(0, -52, 0), head=(0, 24, 0))
"""The hands folded before the breast, the head bowed over them."""

# ---------------------------------------------------------------------------------------------- on their feet
ASTRIDE = {"left_foot": (-0.01, 0, -0.11), "right_foot": (0.01, 0, 0.11), "feet_turn": (8, -8)}
"""Nobody is on guard here: the feet are closer together than in the library's way of standing."""
BENT = ASTRIDE | {"hips": (0, -0.13, -0.10), "hips_turn": (0, 38, 0), "chest": (0, 42, 0), "head": (0, -20, 0)}
"""Bent over what stands knee-high."""


def rummages(at: float, right: Way, left: Way, twist: float, **more: Any) -> Moment:
    return hands(at, right, left, **BENT | {"chest": (twist, 42, 0)} | more)


RUMMAGED = (
    rummages(0.0, (-0.12, 0.52, 0.62), (0.14, 0.56, 0.58), 0),
    rummages(0.5, (-0.04, 0.46, 0.68), (0.18, 0.64, 0.52), 8),
    rummages(1.0, (-0.18, 0.62, 0.56), (0.05, 0.46, 0.68), -8),
    rummages(1.5, (-0.10, 0.47, 0.66), (0.20, 0.58, 0.56), 6),
    rummages(2.0, (-0.20, 0.51, 0.62), (0.10, 0.48, 0.64), -4),
    # Something is lifted out, looked at, and let fall back.
    rummages(2.7, (-0.05, 0.92, 0.46), (0.06, 0.92, 0.46), 0, hips=(0, -0.05, -0.06), hips_turn=(0, 14, 0), chest=(0, 14, 0), head=(0, 14, 0)),
    rummages(3.6, (-0.05, 0.95, 0.45), (0.06, 0.94, 0.45), 0, hips=(0, -0.05, -0.06), hips_turn=(0, 13, 0), chest=(0, 12, 0), head=(10, 16, 0)),
    rummages(4.2, (-0.10, 0.58, 0.60), (0.12, 0.58, 0.60), 0),
    rummages(4.7, (-0.18, 0.50, 0.64), (0.14, 0.52, 0.62), -4),
)

LID = 0.76
"""How high the top of a table, a crate or a barrel is that hands go over, in metres."""
ON_IT = 0.04
"""How far over what it lies on the middle of a closed hand is."""


def smoothed_over(rounds: int, takes: float) -> tuple[Moment, ...]:
    """One hand goes round over a table's top or a lid, the other leans on it."""
    found = []
    for step in range(rounds * 4):
        turn = np.pi / 2 * step
        aside, ahead = 0.10 * np.cos(turn), 0.07 * np.sin(turn)
        found.append(hands(step * takes / 4, (-0.10 + aside, LID + ON_IT, 0.60 + ahead), (0.22, LID + ON_IT, 0.52), hips=(0, -0.05, -0.05), hips_turn=(3 * np.cos(turn), 23, 0), chest=(5 * np.cos(turn), 25 + 2 * np.sin(turn), 0), head=(0, 3, 0), **ASTRIDE))
    return tuple(found)


GOES_OVER = smoothed_over(3, 1.4)
LOOKED_OVER_IT = (
    *GOES_OVER,
    # The hands change over, and whoever it is looks along it.
    replace(GOES_OVER[0], at=4.4, grip=(-0.24, LID + ON_IT, 0.52), left_at=(0.08, LID + ON_IT, 0.62), chest=(-6, 27, 0), head=(-16, 1, 6)),
    replace(GOES_OVER[0], at=5.4, grip=(-0.24, LID + ON_IT, 0.52), left_at=(0.20, LID + ON_IT, 0.60), chest=(-2, 25, 0), head=(14, 1, 0)),
)

FACE = 0.56
"""How far ahead the end of a keg is that somebody knocks at, in metres."""


def knocks(at: float, aside: float, high: float, off: float, **more: Any) -> Moment:
    """The right fist so far from a keg's end, the left palm against it."""
    return hands(at, (aside, high, FACE - ON_IT - off), (0.19, 0.98, FACE - ON_IT), right_thumb=(0.9, 0.4, 0.1), left_thumb=(-0.65, 0.75, 0.0), **ASTRIDE | {"hips": (0, -0.04, -0.03), "hips_turn": (0, 12, 0), "chest": (0, 14, 0), "head": (0, 8, 0)} | more)


def knocked(at: float, aside: float, high: float, **more: Any) -> tuple[Moment, ...]:
    """Three raps, one after another."""
    return tuple(knocks(at + 0.17 * step, aside, high, 0.0 if step % 2 else 0.09, **more) for step in range(7))


LISTENS = {"chest": (10, 20, 8), "head": (38, 4, 16)}
"""An ear held to it."""
TAPPED = (
    *knocked(0.0, -0.10, 1.02),
    knocks(1.5, -0.12, 1.00, 0.02, **LISTENS),
    knocks(2.6, -0.12, 0.99, 0.02, **LISTENS),
    *knocked(3.0, -0.04, 0.90, head=(0, 14, 0)),
    knocks(4.5, -0.06, 0.92, 0.02, **LISTENS),
    knocks(5.4, -0.06, 0.92, 0.02, **LISTENS),
)

RIM = 0.86
"""How high over the ground the hand goes that stirs, over a cauldron's rim."""
STIRRED_ROUND, STIR_TAKES = 0.09, 1.5


def stirred(rounds: int) -> tuple[Moment, ...]:
    """The ladle upright in the cauldron, its handle going round while its end stays about the middle."""
    found = []
    for step in range(rounds * 4):
        turn = np.pi / 2 * step
        aside, ahead = STIRRED_ROUND * np.cos(turn), STIRRED_ROUND * np.sin(turn)
        found.append(Moment(step * STIR_TAKES / 4, grip=(-0.08 + aside, RIM + 0.12, 0.50 + ahead), along=(aside * 1.2, -1, 0.30 + ahead * 1.2), up=(0, 0.3, 1), left_at=(0.22, 0.98, 0.18), left_along=(-0.7, 0.3, 0.6), from_ground=1, hips=(0.01 * np.cos(turn), -0.03, 0), hips_turn=(4 * np.cos(turn), 10, 0), chest=(6 * np.cos(turn), 16 + 2 * np.sin(turn), 0), head=(0, 14, 0), **ASTRIDE))
    return tuple(found)


TOP = 0.86
"""How high a table's top is, in metres."""


def sawed(at: float, drawn: float) -> Moment:
    """A blade on what lies on a table, drawn back so far, the left hand holding that down."""
    body = ASTRIDE | {"hips": (0, -0.05, 0.02), "hips_turn": (0, 12, 0), "chest": (-6 + drawn * 40, 22, 0), "head": (0, 10, 0)}
    return Moment(at, grip=(-0.10, TOP + 0.13 - drawn * 0.06, 0.50 - drawn), along=(0.30, -0.22, 0.95), up=(0, 1, 0.2), left_at=(0.17, TOP + 0.07, 0.56), left_along=(-0.85, 0.1, 0.5), from_ground=1, **body)


LOOKED_OVER = replace(sawed(0, 0.10), grip=(-0.16, 1.10, 0.34), along=(0.75, 0.25, 0.6), chest=(-4, 10, 0), hips_turn=(0, 4, 0), head=(6, 12, 0))
"""The blade held up to the eyes."""
SAWN = tuple(sawed(0.42 * stroke, 0.21 if stroke % 2 else 0.0) for stroke in range(8)) + (
    replace(LOOKED_OVER, at=3.9),
    replace(LOOKED_OVER, at=4.9, grip=(-0.17, 1.12, 0.35), along=(0.70, 0.35, 0.6), head=(12, 14, 0)),
)

HUNG = hands(0, (-0.17, 1.54, 0.46), (0.15, 1.54, 0.46), right_thumb=(0.7, 0.6, -0.1), left_thumb=(-0.7, 0.6, 0.1), hips_turn=(0, 4, 0), chest=(0, 0, 0), head=(0, -18, 0), **ASTRIDE)
"""Both hands up at a line."""
STRAIGHTENED = (
    HUNG,
    replace(HUNG, at=0.6, grip=(-0.24, 1.52, 0.44), chest=(-6, 0, 0)),
    replace(HUNG, at=1.2, grip=(-0.12, 1.56, 0.47), left_at=(0.22, 1.52, 0.44), chest=(6, 0, 0)),
    replace(HUNG, at=1.9, grip=(-0.16, 1.34, 0.46), left_at=(0.16, 1.34, 0.46), chest=(0, -2, 0), head=(0, -2, 0)),
    replace(HUNG, at=2.6, grip=(-0.17, 1.14, 0.44), left_at=(0.17, 1.14, 0.44), chest=(0, 6, 0), head=(0, 10, 0)),
    replace(HUNG, at=3.3, grip=(-0.16, 1.32, 0.46), left_at=(0.16, 1.32, 0.46), chest=(0, -2, 0), head=(0, -2, 0)),
    replace(HUNG, at=4.0),
    replace(HUNG, at=4.6, grip=(-0.20, 1.55, 0.44), left_at=(0.20, 1.55, 0.44), chest=(0, 0, 0)),
)

IN_THE_PALM: Way = (0.07, 1.10, 0.30)
"""Where the left hand is held flat with the coins on it."""


def counted(at: float, apart: float, **more: Any) -> Moment:
    """The right hand so far over the left palm."""
    aside, high, ahead = IN_THE_PALM
    return hands(at, (aside - 0.05 - apart * 0.5, high + 0.05 + apart, ahead + 0.01), IN_THE_PALM, right_thumb=(0.6, 0.15, 0.75), left_thumb=(0.75, 0.0, 0.65), **ASTRIDE | {"chest": (4, 6, 0), "head": (6, 22, 0)} | more)


COUNTED = (
    *(counted(0.45 * step, 0.12 if step % 2 else 0.0) for step in range(8)),
    counted(3.9, 0.02, head=(-26, 0, 0), chest=(-6, 2, 0)),
    counted(4.7, 0.02, head=(24, 2, 0), chest=(6, 2, 0)),
)

SHADED = replace(STOOD, left_on=1, left_at=(0.09, 0.285, 0.20), left_along=(-0.62, 0.05, -0.75), chest=(16, -3, 0), head=(16, -4, 0), **ASTRIDE)
"""The left hand over the eyes against the glare, the right one on a halberd that stands on the ground."""
LOOKED_OUT = (
    SHADED,
    replace(SHADED, at=1.4, chest=(18, -2, 0), head=(22, -2, 0)),
    replace(SHADED, at=2.6, chest=(-10, -3, 0), head=(-12, -4, 0)),
    replace(SHADED, at=4.0, chest=(-14, -1, 0), head=(-20, 0, 0)),
    replace(SHADED, at=5.0, chest=(0, -3, 0), head=(0, -6, 0)),
)

HAND_ON_THE_RAIL = hands(0, (-0.30, 0.90, 0.24), (0.02, 1.62, 0.20), right_thumb=(0.75, 0.05, 0.6), left_thumb=(-0.85, 0.25, 0.1), **ASTRIDE | {"hips": (-0.03, -0.02, 0.02), "chest": (-6, 8, 0), "head": (-10, 0, 0)})
"""Up on a loft with nothing to hold: the right hand leans on its rail, the left one is over the eyes."""
KEPT_WATCH = (
    HAND_ON_THE_RAIL,
    replace(HAND_ON_THE_RAIL, at=1.6, chest=(-14, 9, 0), head=(-26, 2, 0)),
    replace(HAND_ON_THE_RAIL, at=2.9, chest=(-14, 10, 0), head=(-30, 4, 0)),
    replace(HAND_ON_THE_RAIL, at=4.6, chest=(6, 8, 0), head=(16, 0, 0)),
    replace(HAND_ON_THE_RAIL, at=6.0, chest=(8, 9, 0), head=(26, 3, 0)),
)

BUSY: dict[str, Any] = {"still": True, "one_hand": True, "follows": 0, "blade": False}
KNEEL = "kneel"
"""A man on one knee, held still: a clip of the camp's (`camp-clips.json`)."""
MOVES = {
    "nurse": Move(NURSED, KNEEL, seconds=TIED + 4.5, keeps_head=0, **BUSY),
    "pray": Move((CLASPED, replace(CLASPED, at=1.8, chest=(0, -47, 0), head=(0, 32, 0)), replace(CLASPED, at=3.2, chest=(0, -53, 1), head=(0, 22, 0))), KNEEL, seconds=5.0, keeps_head=0, **BUSY),
    "rummage": Move(RUMMAGED, "idle", seconds=5.2, keeps_head=0.3, **BUSY),
    "look-over": Move(LOOKED_OVER_IT, "idle", seconds=6.0, keeps_head=0.4, **BUSY),
    "knock": Move(TAPPED, "idle", seconds=5.9, keeps_head=0.4, **BUSY),
    "stir": Move(stirred(3), "idle", seconds=3 * STIR_TAKES, keeps_head=0.4, **BUSY),
    "saw": Move(SAWN, "idle", seconds=5.6, keeps_head=0.4, **{**BUSY, "blade": True}),
    "hang-up": Move(STRAIGHTENED, "idle", seconds=5.2, keeps_head=0.4, **BUSY),
    "count": Move(COUNTED, "idle", seconds=5.4, keeps_head=0.4, **BUSY),
    "keep-watch": Move(KEPT_WATCH, "idle", seconds=7.4, keeps_head=0.4, **BUSY),
    "look-out": Move(LOOKED_OUT, "idle", seconds=6.0, keeps_head=0.4, **HELD, **BUSY | {"follows": 0.4, "blade": True}),
}
