"""What those who keep a door of Hell do with a paper: read it, a halberd standing in the right hand, or read along over the other one's arm."""
from dataclasses import replace

from motion import Move
from pole import HELD, STOOD

READ_TAKES = 4.0
"""How long it takes to read a permit through, in seconds; the game goes by the same (`IS_READ_FOR` in `applyTacticalEvent.ts`)."""
BEFORE_THE_EYES = replace(STOOD, left_on=1, left_at=(0.07, 0.03, 0.36), left_along=(-0.25, 0.95, 0.10), chest=(-5, 3, 0), head=(4, 13, 0))
"""The paper upright in the left fist, right before the face."""
AT_ARMS_LENGTH = replace(BEFORE_THE_EYES, left_at=(0.13, 0.01, 0.55), chest=(-9, -5, 0), head=(5, 3, 0))
"""Held as far off as the arm is long, the head drawn back, as the letters are small."""
LEANING_OVER = replace(STOOD, hips=(0, -0.02, 0.02), hips_turn=(0, 5, 0), chest=(8, 15, -5), head=(8, 6, -8))
"""The neck stretched towards what somebody else holds."""

MOVES = {
    "read": Move(
        (
            BEFORE_THE_EYES,
            replace(BEFORE_THE_EYES, at=0.7, head=(-5, 15, 0)),
            replace(AT_ARMS_LENGTH, at=1.3),
            replace(AT_ARMS_LENGTH, at=2.1, head=(-4, 5, 4)),
            replace(BEFORE_THE_EYES, at=2.7, left_at=(0.05, 0.04, 0.29), head=(4, 17, 0)),
            replace(BEFORE_THE_EYES, at=3.4, left_at=(0.05, 0.05, 0.29), head=(-5, 21, 0)),
        ),
        "idle",
        seconds=READ_TAKES,
        follows=0,
        one_hand=True,
        **HELD,
    ),
    "read-along": Move(
        (
            LEANING_OVER,
            replace(LEANING_OVER, at=1.2, chest=(12, 19, -7), head=(3, 9, -10)),
            replace(LEANING_OVER, at=2.2, chest=(10, 17, -6), head=(12, 12, -8)),
            replace(LEANING_OVER, at=3.2, chest=(12, 20, -7), head=(4, 14, -10)),
        ),
        "idle",
        seconds=READ_TAKES,
        follows=0,
        one_hand=True,
        **HELD,
    ),
}
