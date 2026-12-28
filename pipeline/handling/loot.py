"""How whoever carries something large out of a battle goes about it, a painting or a chest: both arms round it, walking, hurrying and struck, and throwing it onto the heap in the end. Such things are all as wide as `BETWEEN_HANDS` says (`pipeline/scenery/finds.py`), whoever carries them."""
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


def moves(body: Body) -> dict[str, Move]:
    """The moves for a body, whose hands have to be as far apart as anybody's, however long its arms are."""
    wide = BETWEEN_HANDS / 2 / (arm_of(body) / ARM)

    def held(at: float, down: float = 0.0, ahead: float = 0.0, **posture: Any) -> Moment:
        return edges(at, (0, HANG - down, BEFORE + ahead), 0, wide=wide, **posture)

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
    }


IN_BATTLE = ("carry", "carry-walk", "carry-run", "carry-hit")
AFTERWARDS = ("carry", "carry-walk", "carry-throw")
"""Which of them are played where, as each file of moves holds only what is played there."""
