"""How whoever carries something large out of a battle goes about it, a painting or a chest: both arms round it, walking, hurrying and struck, and throwing it onto the heap in the end, or, with a relic, setting it in its window at home. Such things are all as wide as `BETWEEN_HANDS` says (`pipeline/scenery/finds.py`), whoever carries them."""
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
        body_leans = {"hips": (0, -0.05 * stepped, 0.05 * bent / 20 + 0.14 * stepped), "hips_turn": (0, bent * 0.4, 0), "chest": (0, bent * 0.75, 0), "head": (0, -bent * 0.45, 0), "left_foot": (0, lifted, 0.14 * stepped)}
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

    def held(at: float, down: float = 0.0, ahead: float = 0.0, **posture: Any) -> Moment:
        return in_palms(edges(at, (0, HANG - down, BEFORE + ahead), 0, wide=wide, **posture))

    def offered(at: float, wider: float) -> Moment:
        """Both hands up, open, with nothing between them any more."""
        return in_palms(edges(at, (0, HANG + 0.50, BEFORE), 0, wide=wide * wider, hips=(0, 0, 0.02), hips_turn=(0, -4, 0), chest=(0, -12, 0), head=(0, -26, 0)))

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
        **{f"set-in-{name}": Move(set_in(*window), "idle", seconds=3.7, still=True, follows=0, loops=False, keeps_head=0.4, **how) for name, window in WINDOWS.items()},
        # Too high for anybody: offered up in both hands, which open, and stay up while it rises by itself.
        "offer-up": Move(
            (
                carried,
                held(0.45, 0.06, -0.02, hips=(0, -0.10, -0.02), hips_turn=(0, 4, 0), chest=(0, 4, 0), head=(0, 6, 0)),
                held(1.20, -0.50, 0.02, hips=(0, 0, 0.02), hips_turn=(0, -4, 0), chest=(0, -10, 0), head=(0, -14, 0)),
                held(1.60, -0.52, 0.02, hips=(0, 0, 0.02), hips_turn=(0, -4, 0), chest=(0, -11, 0), head=(0, -20, 0)),
                offered(2.00, 1.25),
                offered(3.60, 1.35),
                replace(held(4.6), **LETS_GO),
            ),
            "idle",
            seconds=4.6,
            still=True,
            follows=0,
            loops=False,
            keeps_head=0.4,
            **how,
        ),
    }


IN_BATTLE = ("carry", "carry-walk", "carry-run", "carry-hit")
AFTERWARDS = ("carry", "carry-walk", "carry-throw", "set-in-low", "set-in-high", "offer-up")
"""Which of them are played where, as each file of moves holds only what is played there."""
