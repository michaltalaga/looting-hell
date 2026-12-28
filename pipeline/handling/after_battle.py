"""What fighters do once a battle is over, before the gate of Hell: the fallen cling to life or go limp, and whoever is on
their feet throws down what is in their pack, or in their pockets. The right hand does as in the library's move, so that it can go on holding
what it holds."""
from dataclasses import replace

from motion import Moment, Move

FREE = Moment(0, grip=(-0.2, -0.5, 0.0), along=(0, 0, 1), up=(0, 1, 0), right_on=0, left_on=0)
"""Both hands as in the library's move."""

ON_WOUND = replace(FREE, left_on=1, left_at=(0.03, -0.27, 0.20), chest=(0, 24, 0), head=(12, 22, 0))
"""On the back, the left hand on the wound, the head up to see it."""
SUNK = replace(ON_WOUND, left_at=(0.04, -0.28, 0.17), chest=(0, 9, 0), head=(-10, 8, 0))
"""Sunk back, the hand still on the wound."""
ARCHED = replace(ON_WOUND, left_at=(0.08, -0.20, 0.24), hips=(0, 0.10, 0), chest=(0, -5, 0), head=(0, -8, 0))
"""The back arched as the last breath goes out."""
LIMP = replace(FREE, left_on=1, left_at=(0.42, -0.20, 0.17), chest=(0, 0, 0), head=(58, 0, 0))
"""Nothing holds the body any more: the arm lies where it fell, and the head has rolled to its side."""

AT_POCKET = replace(FREE, left_on=1, left_at=(0.21, -0.50, 0.03), chest=(10, 8, -4), head=(24, 16, 0), hips=(0.02, -0.03, 0))
"""The left hand in the pocket at the hip, the eyes on it."""
OVER_CHEST = replace(FREE, left_on=1, left_at=(0.03, -0.30, 0.50), chest=(-16, 20, 0), head=(0, 14, 0), hips=(0, -0.06, 0.05))
"""The left hand stretched out over the chest, the body leaning after it."""
IN_PACK = replace(FREE, left_on=1, left_at=(0.15, 0.09, -0.16), left_along=(-0.5, 0.6, 0.6), chest=(14, -4, -5), head=(26, 4, 0), hips=(0, -0.02, 0.01))
"""The left hand over the shoulder, in the top of a pack on the back."""
ALOFT = replace(FREE, right_on=1, grip=(-0.16, 0.30, 0.16), along=(0.05, 1.0, 0.05), up=(0, 0, -1), left_on=1, left_at=(0.36, -0.30, 0.02), chest=(-6, -9, 0), head=(-6, -16, 0))
"""What is held raised to the sky, the back arched after it, the other hand a fist."""

BENT_DOWN = replace(
    FREE,
    right_on=1,
    grip=(-0.17, 0.07, 0.66),
    along=(0.97, 0, 0.25),
    up=(0, 1, 0),
    left_on=1,
    left_at=(0.17, 0.07, 0.58),
    left_along=(-0.9, 0, 0.42),
    from_ground=1,
    hips=(0, -0.53, 0.04),
    hips_turn=(0, 40, 0),
    chest=(0, 34, 0),
    head=(0, 6, 0),
)
"""Down on one knee, both hands on the ground ahead of them, round what lies there."""

MOVES = {
    "cling": Move(
        (
            ON_WOUND,
            replace(ON_WOUND, at=0.45, chest=(0, 29, 0), head=(6, 26, 0)),
            replace(SUNK, at=1.0),
            replace(SUNK, at=1.25, chest=(0, 11, 2), head=(-14, 6, 0)),
            replace(ON_WOUND, at=1.75, chest=(0, 21, -2), head=(14, 18, 0)),
        ),
        "get-up",
        seconds=2.3,
        still=True,
        one_hand=True,
        keeps_head=0,
    ),
    "go-limp": Move(
        (
            ON_WOUND,
            replace(ARCHED, at=0.4),
            replace(ARCHED, at=0.7, left_at=(0.12, -0.18, 0.28), head=(4, -10, 0)),
            replace(LIMP, at=1.05, left_at=(0.30, -0.16, 0.24), head=(20, -2, 0)),
            replace(LIMP, at=1.4),
            replace(LIMP, at=1.6),
        ),
        "get-up",
        seconds=1.6,
        still=True,
        one_hand=True,
        keeps_head=0,
        loops=False,
    ),
    "empty-pocket": Move(
        (
            FREE,
            replace(AT_POCKET, at=0.32),
            replace(AT_POCKET, at=0.50, left_at=(0.22, -0.54, 0.05)),
            replace(AT_POCKET, at=0.62, left_at=(0.23, -0.46, 0.08)),
            replace(OVER_CHEST, at=0.95),
            replace(OVER_CHEST, at=1.10, left_at=(0.03, -0.33, 0.50)),
            replace(AT_POCKET, at=1.45),
            replace(AT_POCKET, at=1.60, left_at=(0.22, -0.54, 0.05)),
            replace(AT_POCKET, at=1.70, left_at=(0.23, -0.46, 0.08)),
            replace(OVER_CHEST, at=2.05, left_at=(-0.02, -0.28, 0.52), chest=(-20, 23, 0)),
            replace(OVER_CHEST, at=2.25, left_at=(-0.02, -0.32, 0.52), chest=(-20, 24, 0)),
            replace(FREE, at=2.7),
        ),
        "idle",
        seconds=2.7,
        still=True,
        one_hand=True,
        follows=0.8,
        loops=False,
        keeps_head=0.6,
    ),
    "unpack": Move(
        (
            FREE,
            replace(IN_PACK, at=0.20, left_at=(0.30, -0.02, 0.18), chest=(6, 0, -2), head=(12, 2, 0)),
            replace(IN_PACK, at=0.48),
            replace(IN_PACK, at=0.66, left_at=(0.13, 0.05, -0.17)),
            replace(IN_PACK, at=0.82, left_at=(0.20, 0.16, -0.06), head=(10, 4, 0)),
            replace(OVER_CHEST, at=1.22),
            replace(OVER_CHEST, at=1.36, left_at=(0.03, -0.33, 0.50)),
            replace(IN_PACK, at=1.62, left_at=(0.28, -0.02, 0.20), chest=(4, 4, -2), head=(10, 4, 0)),
            replace(IN_PACK, at=1.92),
            replace(IN_PACK, at=2.08, left_at=(0.12, 0.05, -0.17)),
            replace(IN_PACK, at=2.24, left_at=(0.20, 0.16, -0.06), head=(10, 4, 0)),
            replace(OVER_CHEST, at=2.64, left_at=(-0.02, -0.28, 0.52), chest=(-20, 23, 0)),
            replace(OVER_CHEST, at=2.82, left_at=(-0.02, -0.32, 0.52), chest=(-20, 24, 0)),
            replace(FREE, at=3.3),
        ),
        "idle",
        seconds=3.3,
        still=True,
        one_hand=True,
        follows=0.8,
        loops=False,
        keeps_head=0.6,
    ),
    "take-up": Move(
        (
            FREE,
            replace(BENT_DOWN, at=0.55),
            replace(BENT_DOWN, at=0.70),
            replace(FREE, at=1.4),
        ),
        "idle",
        seconds=1.4,
        still=True,
        one_hand=True,
        follows=0,
        loops=False,
        keeps_head=0.2,
    ),
    "exult": Move(
        (
            FREE,
            replace(ALOFT, at=0.22, grip=(-0.24, -0.38, 0.14), along=(0.1, 0.6, 0.6), left_at=(0.26, -0.40, 0.14), chest=(-4, 14, 0), head=(0, 12, 0), hips=(0, -0.07, 0)),
            replace(ALOFT, at=0.52),
            replace(ALOFT, at=0.80, grip=(-0.17, 0.22, 0.18)),
            replace(ALOFT, at=1.05),
            replace(ALOFT, at=1.30, grip=(-0.17, 0.25, 0.17)),
            replace(FREE, at=1.8),
        ),
        "idle",
        seconds=1.8,
        still=True,
        one_hand=True,
        follows=0.8,
        loops=False,
        keeps_head=0.4,
    ),
}
