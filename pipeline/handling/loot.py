"""How whoever carries something large out of a battle goes about it, a painting or a chest: both arms round it, walking, hurrying and struck, and throwing it onto the heap in the end, or, with a relic, setting it in its window at home, or, between two, somebody who fell, whom they take up from the ground and lay down on a stretcher. Such things are all as wide as `BETWEEN_HANDS` says (`pipeline/scenery/finds.py`), whoever carries them."""
from dataclasses import replace
from typing import Any

import numpy as np

from body import Body
from markers import LETS_GO, edges
from motion import ARM, Moment, Move, arm_of
from struck import SECONDS

BETWEEN_HANDS = 0.58
"""How far apart the hollows of the hands are, in metres: a little less than the thing is wide, as it lies in its bearer's palms."""
CUPPED, CLOSED = 28, 0.3
"""How far the palms are turned up under it, in degrees, and how far the fingers are closed, from stretched out to a fist."""
HANG, BEFORE = -0.40, 0.42
"""How far under the middle between the shoulders and ahead of it the hands are, in metres."""
THROWN_AT = 0.66
"""When it leaves the hands, in seconds; the game goes by the same moment."""
WINDOWS = {"low": (0.71, 1.20), "high": (1.07, 1.28)}
"""How high over the ground the windows are that a relic is set in by hand, as in the smaller Reliquary (`pipeline/camp/altarpiece.py`), and how far before the middle of each its bearer stands, in metres; the game goes by the same (`settingIn.ts`)."""
OVER_ITS_FOOT, BEHIND_ITS_MIDDLE = 0.05, 0.06
"""How high over the foot of a relic on its cushion the hands are, and how far behind its middle, in metres."""
JUTS, BACK, FREE = 0.15, 0.10, 0.035
"""How far out of the window it still juts as it is set down on the edge, and how far back along its sides the hands go then, and up from under it, to push it in, in metres; the game goes by the same."""
STEPS_NEARER = 0.1
"""How much nearer to a window a step brings whoever reaches into it, in metres: any further, and the front of a wide skirt is in the wall under it."""

LIFTED, LAID = 2.3, 1.9
"""How long it takes to take up what lies on the ground before the feet, and to lay it down on something low, in seconds; when it is off the one and on the other the game goes by (`liftingBack.ts`)."""
GROUND = {"high": 0.05, "ahead": 0.88}
"""Where the hands are under what lies on the ground, how high and how far ahead, in metres: so far that nobody stands in somebody who lies there before they reach for them, which the game goes by too (`liftingBack.ts`)."""
STEPS_UP = {"foot": 0.32, "hips": 0.17}
"""How far a step up to it brings one foot, and the hips after it, in metres."""
LOW = {"high": 0.31, "ahead": 0.60}
"""The same as they lay it down: the cloth of a stretcher that stands on its feet, and its middle."""
SET_DOWN = {"seconds": 2.4, "high": 0.17, "ahead": 0.57}
"""How long it takes to set down on the ground whatever one has both arms round, in seconds, and where the hands are as it stands there, at its sides, a little nearer than its middle; the game goes by the same (`settingDownThere.ts`)."""
STEPS_BACK, TURNED_IN = 0.20, 38
"""How far the right foot goes back for that, in metres, and how far it turns in, in degrees: turned out, as they stand, that knee is where the arm comes down."""


def in_palms(moment: Moment) -> Moment:
    """The same with the thing lying in both palms, turned up under it."""
    out, up = np.sin(np.radians(CUPPED)), np.cos(np.radians(CUPPED))
    return replace(moment, along=(-out, up, 0), left_along=(out, up, 0))


def moves(body: Body) -> dict[str, Move]:
    """The moves for a body, whose hands have to be as far apart as anybody's, however long its arms are."""
    reach = arm_of(body) / ARM
    wide = BETWEEN_HANDS / 2 / reach

    def at_window(at: float, high: float, ahead: float, lean: float, stepped: float, lifted: float = 0, wide: float = 1) -> Moment:
        """The hands so high over the ground and so far ahead, by a back that leans so far, farther where arms are short, and the front foot a share of a step nearer."""
        bent = lean / reach**2
        body_leans = {"hips": (0, -0.05 * stepped, 0.05 * bent / 20 + STEPS_NEARER * stepped), "hips_turn": (0, bent * 0.4, 0), "chest": (0, bent * 0.75, 0), "head": (0, -bent * 0.45, 0), "left_foot": (0, lifted, STEPS_NEARER * stepped)}
        return in_palms(edges(at, (0, high, ahead), 0, wide=BETWEEN_HANDS / 2 * wide, from_ground=1, **body_leans))

    def set_in(floor: float, away: float) -> tuple[Moment, ...]:
        """Lifted over a window's edge and set down on it, pushed in from there and let go."""
        high, inside = floor + OVER_ITS_FOOT, away - BEHIND_ITS_MIDDLE
        on_edge = inside - JUTS
        return (
            carried,
            at_window(0.60, high + 0.13, 0.48, 0, 0.4, 0.07),
            at_window(1.10, high + 0.09, on_edge - 0.12, 26, 1),
            at_window(1.50, high + 0.06, on_edge, 36, 1),
            at_window(1.70, high, on_edge, 38, 1),
            at_window(2.00, high + FREE, on_edge - BACK, 32, 1),
            at_window(2.50, high + FREE, inside - BACK, 42, 1),
            at_window(2.64, high + FREE, inside - BACK - 0.02, 41, 1, wide=1.14),
            at_window(2.95, high + FREE + 0.02, 0.62, 18, 1, wide=1.14),
            replace(at_window(3.30, high + 0.04, 0.50, 4, 0.5, 0.06), **LETS_GO),
            replace(held(3.7), **LETS_GO),
        )

    def stooped(at: float, high: float, ahead: float, down: float, lean: float, wide: float = 1, stepped: float = 0, lifted: float = 0) -> Moment:
        """The hands so low over the ground and so far ahead, by hips that go down so far and a back that leans so far, one foot ahead of the other, and that one a share of a step nearer."""
        left_foot = (0.05, lifted, 0.10 + STEPS_UP["foot"] * stepped)
        body_leans = {"hips": (0, -down, STEPS_UP["hips"] * stepped), "hips_turn": (0, lean * 0.55, 0), "chest": (0, lean * 0.45, 0), "head": (0, 10, 0), "left_foot": left_foot, "right_foot": (-0.05, 0, -0.10), "feet_turn": (14, -14)}
        return in_palms(edges(at, (0, high, ahead), 0, wide=BETWEEN_HANDS / 2 * wide, from_ground=1, **body_leans))

    def crouched(at: float, high: float, ahead: float, down: float, lean: float, wide: float = 1, stepped: float = 1, lifted: float = 0) -> Moment:
        """The same with the other foot a share of a step back."""
        return replace(stooped(at, high, ahead, down, lean, wide), hips=(0, -down, -STEPS_BACK / 2 * stepped), left_foot=(0, 0, 0), right_foot=(0, lifted, -STEPS_BACK * stepped), feet_turn=(0, TURNED_IN * stepped))

    def held(at: float, down: float = 0.0, ahead: float = 0.0, **posture: Any) -> Moment:
        return in_palms(edges(at, (0, HANG - down, BEFORE + ahead), 0, wide=wide, **posture))

    carried = held(0, hips=(0, -0.04, 0), hips_turn=(0, -4, 0), chest=(0, -7, 0), head=(0, 4, 0))
    how: dict[str, Any] = {"one_hand": True, "blade": False, "closed": CLOSED}
    return {
        "carry": Move((carried,), "idle", follows=0, **how),
        "carry-walk": Move((carried,), "walk", stride=0.75, follows=0, **how),
        "carry-run": Move((carried,), "jog", stride=0.85, follows=0, **how),
        # A blow can't fold them over what they carry: it staggers them back a step, and their knees give.
        "carry-hit": Move(
            (
                carried,
                held(0.10, 0, 0.03, hips=(0, -0.03, -0.12), chest=(10, -13, 4), head=(8, -18, 0), left_foot=(0, 0, 0), right_foot=(-0.02, 0.07, -0.16)),
                held(0.22, 0.03, 0.04, hips=(0, -0.10, -0.27), chest=(8, -10, 3), head=(4, -6, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
                held(0.38, 0.06, 0.05, hips=(0, -0.20, -0.26), chest=(-4, 2, 0), head=(0, 22, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
                held(0.52, 0.05, 0.03, hips=(0, -0.15, -0.20), chest=(-3, 1, 0), head=(0, 14, 0), left_foot=(0, 0, 0), right_foot=(-0.04, 0, -0.44)),
                held(0.68, 0.02, 0.01, hips=(0, -0.07, -0.08), chest=(0, -3, 0), head=(0, 6, 0), right_foot=(-0.02, 0.06, -0.18)),
                replace(carried, at=SECONDS),
            ),
            "idle",
            seconds=SECONDS,
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
        "carry-throw": Move(
            (
                carried,
                held(0.34, 0.12, -0.08, hips=(0, -0.13, -0.05), hips_turn=(0, 8, 0), chest=(0, 12, 0), head=(0, 0, 0)),
                held(0.58, -0.22, 0.10, hips=(0, -0.02, 0.05), hips_turn=(0, -4, 0), chest=(0, -6, 0), head=(0, 6, 0)),
                replace(held(THROWN_AT + 0.10, -0.24, 0.16, hips=(0, -0.02, 0.06), chest=(0, 2, 0), head=(0, 10, 0)), **LETS_GO),
                replace(held(1.5), **LETS_GO),
            ),
            "idle",
            seconds=1.5,
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
        "carry-lift": Move(
            (
                replace(held(0), **LETS_GO),
                stooped(0.3, 0.62, 0.50, 0.12, 16, stepped=0.5, lifted=0.08),
                stooped(0.6, 0.30, GROUND["ahead"] - 0.14, 0.38, 46, stepped=1),
                stooped(1.0, GROUND["high"], GROUND["ahead"], 0.55, 74, stepped=1),
                stooped(1.2, GROUND["high"], GROUND["ahead"], 0.55, 74, stepped=1),
                stooped(1.6, 0.50, 0.60, 0.32, 34, stepped=1),
                stooped(1.85, 0.74, 0.50, 0.14, 12, stepped=0.5, lifted=0.06),
                replace(carried, at=2.1),
                replace(carried, at=LIFTED),
            ),
            "idle",
            seconds=LIFTED,
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
        "carry-lay": Move(
            (
                carried,
                stooped(0.5, 0.62, 0.52, 0.22, 36),
                stooped(0.9, LOW["high"], LOW["ahead"], 0.42, 62),
                stooped(1.05, LOW["high"], LOW["ahead"], 0.42, 62),
                stooped(1.35, LOW["high"] + 0.06, 0.28, 0.34, 46, wide=1.05),
                replace(held(LAID), **LETS_GO),
            ),
            "idle",
            seconds=LAID,
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
        # The hands go off it to the sides, and are clear of it before they come up again.
        "carry-set-down": Move(
            (
                carried,
                crouched(0.25, 0.80, 0.38, 0.12, 16, stepped=0.5, lifted=0.06),
                crouched(0.55, 0.60, 0.42, 0.26, 36),
                crouched(1.05, SET_DOWN["high"], SET_DOWN["ahead"], 0.56, 72),
                crouched(1.20, SET_DOWN["high"], SET_DOWN["ahead"], 0.56, 72),
                crouched(1.40, SET_DOWN["high"] + 0.05, SET_DOWN["ahead"] - 0.05, 0.54, 70, wide=1.6),
                crouched(1.70, 0.52, 0.32, 0.30, 38, wide=1.4),
                replace(crouched(2.0, 0.70, 0.30, 0.08, 6, stepped=0.5, lifted=0.06), **LETS_GO),
                replace(held(2.25), **LETS_GO),
                replace(held(SET_DOWN["seconds"]), **LETS_GO),
            ),
            "idle",
            seconds=SET_DOWN["seconds"],
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
        **{f"set-in-{name}": Move(set_in(*window), "idle", seconds=3.7, still=True, follows=0, loops=False, keeps_head=0.4, **how) for name, window in WINDOWS.items()},
    }


IN_BATTLE = ("carry", "carry-walk", "carry-run", "carry-hit")
AFTERWARDS = ("carry", "carry-walk", "carry-throw", "carry-lift", "carry-lay", "carry-set-down", "set-in-low", "set-in-high")
"""Which of them are played where, as each file of moves holds only what is played there."""
