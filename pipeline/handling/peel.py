"""How a relic is lifted into a window that no hand reaches: borne home on the board of a baker's long shovel, upright in both hands like a cross in a procession, then lowered before the window, pushed over its edge and set down there, and the board drawn out from under it. Once that is done the shovel is planted in the earth, where it stays."""
from dataclasses import replace
from typing import Any

import numpy as np

from body import Body
from markers import LETS_GO
from motion import ARM, Moment, Move, Way, arm_of

LONG = 2.80
"""How long the shovel's shaft is, from its foot to the pin its board swings on, in metres, as it is made (`pipeline/camp/peel.py`)."""
LOW_HAND, HIGH_HAND = 0.75, 1.17
"""How far up the shaft from its foot the hands are as it is borne, in metres; its own grip is where the lower one, the right hand, then is, and the game goes by that (`PEEL` in `peel.ts`)."""
AHEAD, THICK = 0.34, 0.03
"""How far ahead of the pin the middle of a relic is, and how high over a window's floor its board's top is once it lies on it, in metres; the game goes by the same (`peel.ts`)."""
WINDOWS = {"low": (2.22, 2.77), "middle": (2.83, 2.48), "high": (3.52, 1.90)}
"""How high over the ground the windows are that a relic is lifted into, as in both Reliquaries at the size they stand in the camp, and how far before the middle of each its bearer stands, in metres; the game goes by the same (`settingIn.ts`)."""
ASIDE = 0.20
"""How far to the right of the body's middle the shovel is as it goes in, in metres: its bearer stands so far beside the window's middle."""
JUTS, CLEARS, DRAWN = 0.50, 0.09, 0.62
"""How far out of the window the relic still is as it is held before that, how high over its floor it goes in, and how far out the board is then drawn, in metres; the game goes by the same (`LIFT` in `settingIn.ts`)."""
BEFORE = 0.32
"""How far ahead of the middle between the feet the shovel is borne, in metres."""


def on_shaft(at: float, pin: tuple[float, float], hand: tuple[float, float], apart: float, **body: Any) -> Moment:
    """The shovel's pin so far ahead of the feet and so high over the ground, the right hand on the shaft here and the left one so far on along it."""
    way = np.array(pin) - np.array(hand)
    off = float(np.linalg.norm(way))
    ahead, high = way / off
    along: Way = (0, high, ahead)
    return Moment(at, grip=(-ASIDE, hand[1], hand[0]), along=along, up=(0, ahead, -high), slide=LONG - off - LOW_HAND, left=LONG - off - LOW_HAND + apart, from_ground=1, **body)


FEET: dict[str, Any] = {"left_foot": (0.06, 0, 0.18), "right_foot": (-0.06, 0, -0.10), "feet_turn": (6, -22)}
HANDS_THERE = {"low": ((-0.10, 1.03), (0.24, 1.05), (-0.18, 1.02)), "middle": ((0.0, 1.06), (0.28, 1.12), (-0.04, 1.04)), "high": ((0.24, 1.10), (0.38, 1.17), (0.20, 1.08))}
"""Where the right hand is, ahead of the feet and over the ground: as the relic is held before each window, once it is in, and once the board is drawn out, in metres."""
APART = {"low": 0.42, "middle": 0.40, "high": 0.32}
"""How far apart the hands are on the shaft by then, in metres: the steeper it stands, the nearer, as the left one has to reach up."""
LOOKS_UP = {"low": -10, "middle": -18, "high": -26}
PLANTED = (0.32, 0.20)
"""Where the shovel is planted: so far to the right of the body's middle, and ahead of it, in metres; the game goes by the same (`peel.ts`)."""
IN_THE_EARTH = -0.14
"""How far under the ground its foot is then, in metres."""


def lifted_in(name: str) -> tuple[Moment, ...]:
    """Lowered before the window, pushed in over its edge, set down on its floor, and the board drawn out."""
    floor, away = WINDOWS[name]
    before, inside, drawn = HANDS_THERE[name]
    in_place, up = away - AHEAD, LOOKS_UP[name]

    def reaching(at: float, pin: tuple[float, float], hand: tuple[float, float], pushed: float) -> Moment:
        """The back goes along with the arms, the farther they push."""
        return on_shaft(at, pin, hand, APART[name], hips=(0, -0.03 - 0.03 * pushed, -0.05 + 0.15 * pushed), hips_turn=(-14, 2 * pushed, 0), chest=(-14, -4 + 12 * pushed, 0), head=(22, up - 4 * pushed, 0), **FEET)

    held = reaching(1.5, (in_place - JUTS, floor + CLEARS), before, 0)
    return (
        BORNE,
        held,
        replace(held, at=1.75),
        reaching(2.5, (in_place, floor + CLEARS), (inside[0], inside[1] + 0.03), 1),
        reaching(2.8, (in_place, floor + THICK), inside, 1),
        reaching(3.0, (in_place, floor + THICK), inside, 1),
        reaching(3.5, (away - AHEAD - DRAWN, floor + THICK), drawn, -0.2),
        reaching(3.7, (away - AHEAD - DRAWN - 0.05, floor + THICK + 0.05), drawn, -0.2),
        replace(BORNE, at=5.0),
    )


BORNE = Moment(0, grip=(-0.07, -0.34, 0.33), along=(0, 1, 0), up=(0, 0, -1), left=HIGH_HAND - LOW_HAND, chest=(-6, -4, 0), head=(6, 0, 0))
"""Upright before the right shoulder, the face beside it."""


def planted(at: float, end: float, lean: float, sinks: float, higher: float = 0.22, **more: Any) -> Moment:
    """Upright beside the feet, its foot so high over the ground, the hands farther up it than before."""
    aside, ahead = PLANTED
    return Moment(at, grip=(-aside, end + LOW_HAND + higher, ahead), along=(0, 1, 0), up=(0, 0, -1), slide=higher, left=higher + 0.34, from_ground=1, hips=(0, -sinks, 0), hips_turn=(-6, lean * 0.5, 0), chest=(-10, lean * 0.5, 0), head=(8, 0, 0), **more)


PLANTING = (
    BORNE,
    planted(0.50, 0.22, 0, 0.0),
    planted(0.72, -0.05, 14, 0.07),
    planted(0.88, -0.05, 12, 0.06),
    planted(1.15, IN_THE_EARTH, 22, 0.12),
    planted(1.35, IN_THE_EARTH, 16, 0.08),
    planted(1.90, IN_THE_EARTH, 0, 0.0, **LETS_GO),
)
"""Pushed into the earth in two goes, and let go."""


def moves(body: Body) -> dict[str, Move]:
    """The moves for a body, on whose hands the shovel is as long as on anybody's, however long its arms are."""
    reach = arm_of(body) / ARM

    def true(moments: tuple[Moment, ...]) -> tuple[Moment, ...]:
        return tuple(replace(moment, slide=moment.slide / reach, left=moment.left / reach) for moment in moments)

    once: dict[str, Any] = {"still": True, "loops": False, "keeps_head": 0.4}
    how: dict[str, Any] = {"blade": False, "follows": 0, "closed": 0.95}
    return {
        "aloft": Move(true((BORNE,)), "idle", **how),
        "aloft-walk": Move(true((BORNE,)), "walk", stride=0.75, **how),
        **{f"lift-in-{name}": Move(true(lifted_in(name)), "idle", seconds=5.0, **once, **how) for name in WINDOWS},
        "aloft-plant": Move(true(PLANTING), "idle", seconds=1.9, **once, **how),
    }
