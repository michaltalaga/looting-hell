"""How whoever carries something large out of a battle goes about it, a painting or a chest: both arms round it, walking, hurrying and struck, and throwing it onto the heap in the end, or, with a relic, setting it in its window at home. Such things are all as wide as `BETWEEN_HANDS` says (`pipeline/scenery/finds.py`), whoever carries them."""
from dataclasses import replace
from typing import Any

from body import Body
from markers import LETS_GO, edges
from motion import ARM, Moment, Move, arm_of
from struck import SECONDS

BETWEEN_HANDS = 0.65
"""How far apart the middles of the hands are, in metres: the thing's width, and a palm at either side."""
HANG, BEFORE = -0.40, 0.42
"""How far under the middle between the shoulders and ahead of it the hands are, in metres."""
THROWN_AT = 0.66
"""When it leaves the hands, in seconds; the game goes by the same moment."""
WINDOWS = {"low": (0.77, 0.36), "high": (1.14, 0.20)}
"""How high over the ground the windows are that a relic is set in by hand, as in the smaller Reliquary (`pipeline/camp/altarpiece.py`), and how high over its foot it is held there: lower down where the window is high. In metres; the game picks the nearest (`relicWindow.ts`)."""
SHOVED_TO, SHOVED_BY = 0.95, 0.75
"""How far before the feet the hands go into a window, in metres, and how near to each other behind what they shove, as a share of how far apart they hold it."""


def moves(body: Body) -> dict[str, Move]:
    """The moves for a body, whose hands have to be as far apart as anybody's, however long its arms are."""
    reach = arm_of(body) / ARM
    wide = BETWEEN_HANDS / 2 / reach

    def before_window(at: float, high: float, ahead: float, lean: float, narrow: float = 1, **posture: object) -> Moment:
        """Held before a window, or in it, so high over the ground, by a back that leans so far: farther where arms are short."""
        bent = lean / reach**2
        body_leans = {"hips": (0, -0.03, 0.05 * bent / 20), "hips_turn": (0, bent * 0.4, 0), "chest": (0, bent * 0.75, 0), "head": (0, -bent * 0.45, 0)}
        return edges(at, (0, high, ahead), 0, wide=BETWEEN_HANDS / 2 * narrow, from_ground=1, **(body_leans | posture))

    def set_in(floor: float, held_at: float) -> tuple[Moment, ...]:
        """Lifted over a window's edge, set down on it, shoved in and let go."""
        high = floor + held_at
        return (
            carried,
            before_window(0.65, high + 0.09, 0.50, 0),
            before_window(1.15, high + 0.07, 0.66, 12),
            before_window(1.50, high + 0.01, 0.68, 15),
            before_window(1.75, high + 0.01, 0.68, 15),
            before_window(1.95, high, 0.72, 22, SHOVED_BY),
            before_window(2.30, high, SHOVED_TO, 42, SHOVED_BY),
            before_window(2.50, high, SHOVED_TO, 41, SHOVED_BY),
            replace(before_window(2.85, high + 0.02, 0.62, 16), **LETS_GO),
            replace(held(3.4), **LETS_GO),
        )

    def held(at: float, down: float = 0.0, ahead: float = 0.0, **posture: Any) -> Moment:
        return edges(at, (0, HANG - down, BEFORE + ahead), 0, wide=wide, **posture)

    def offered(at: float, wider: float) -> Moment:
        """Both hands up, open, with nothing between them any more."""
        return edges(at, (0, HANG + 0.50, BEFORE), 0, wide=wide * wider, hips=(0, 0, 0.02), hips_turn=(0, -4, 0), chest=(0, -12, 0), head=(0, -26, 0))

    carried = held(0, hips=(0, -0.04, 0), hips_turn=(0, -4, 0), chest=(0, -7, 0), head=(0, 4, 0))
    how: dict[str, Any] = {"one_hand": True, "blade": False}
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
        **{f"set-in-{name}": Move(set_in(*window), "idle", seconds=3.4, still=True, follows=0, loops=False, keeps_head=0.4, **how) for name, window in WINDOWS.items()},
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
