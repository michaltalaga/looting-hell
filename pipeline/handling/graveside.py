"""What is done at a grave: it is dug, earth is shovelled back into it, and a blessing said over it."""
from dataclasses import replace
from typing import Any

import numpy as np

from motion import Moment, Move, Way

BLADE = 0.90
"""How far from a spade's own grip, where the right hand holds it, its blade ends, in metres."""
LOW_HAND = -0.32
"""How far along the shaft the left hand is, toward the blade."""


def spade(at: float, tip: Way, blade: Way, back: Way, higher: float = 0.0, **body: Any) -> Moment:
    """The end of the blade here, counted from between the feet, the blade pointing there and its back facing that way. Both hands may hold it higher up the shaft, by so many metres."""
    along = -np.array(blade) / np.linalg.norm(blade)
    grip = np.array(tip) + along * (BLADE + higher)
    return Moment(at, grip=tuple(grip.tolist()), along=tuple(along.tolist()), up=back, slide=higher, left=LOW_HAND + higher, from_ground=1, **body)


FEET = {"left_foot": (0.10, 0, 0.20), "right_foot": (-0.06, 0, -0.06), "feet_turn": (18, -12)}
"""One foot ahead of the other, on the side the earth is taken from."""
EMPTY = spade(0, (0.44, 0.40, 0.68), (0.70, -0.42, 0.46), (0, -1, 0), hips=(0, -0.06, 0.03), hips_turn=(10, 10, 0), chest=(8, 25, 0), head=(6, 10, 0), **FEET)
DRAWN_BACK = spade(0, (0.42, 0.36, 0.60), (0.74, -0.40, 0.42), (0, -1, 0), hips=(-0.02, -0.08, -0.05), hips_turn=(14, 14, 0), chest=(8, 28, 0), head=(6, 6, 0), **FEET)
IN_THE_HEAP = spade(0, (0.66, 0.22, 0.78), (0.76, -0.40, 0.46), (0, -1, 0), hips=(0.06, -0.15, 0.06), hips_turn=(18, 20, 0), chest=(14, 38, 0), head=(4, 4, 0), **FEET)
LEVERED = spade(0, (0.60, 0.52, 0.72), (0.84, -0.05, 0.50), (0, -1, 0), hips=(0.04, -0.14, 0.04), hips_turn=(16, 18, 0), chest=(12, 37, 0), head=(4, 6, 0), **FEET)
SWUNG = spade(0, (0.06, 0.74, 1.02), (0.36, 0.04, 0.90), (0, -1, 0), hips=(-0.02, -0.06, 0.02), hips_turn=(0, 8, 0), chest=(0, 18, 0), head=(0, 8, 0), **FEET)
THROWN = spade(0, (-0.16, 0.76, 1.06), (0.12, -0.05, 0.98), (0.92, 0.30, 0.1), hips=(-0.04, -0.07, 0.05), hips_turn=(-10, 10, 0), chest=(-12, 22, 0), head=(0, 10, 0), **FEET)
SHAKEN = spade(0, (-0.17, 0.66, 1.06), (0.12, -0.16, 0.96), (0.98, 0.0, 0.1), hips=(-0.04, -0.08, 0.05), hips_turn=(-10, 11, 0), chest=(-12, 24, 0), head=(0, 10, 0), **FEET)

READY = spade(0, (0.12, 0.16, 0.80), (0.20, -0.76, 0.62), (0, -0.63, -0.77), higher=0.24, hips=(0, -0.07, 0.02), hips_turn=(10, 6, 0), chest=(12, 12, 0), head=(8, 0, 0), **FEET)
"""Digging: the spade over the hole ahead, held high up its shaft."""
RAISED = spade(0, (0.10, 0.20, 0.74), (0.14, -0.86, 0.48), (0, -0.48, -0.86), higher=0.28, hips=(0, -0.03, 0), hips_turn=(2, 2, 0), chest=(2, 6, 0), head=(14, 0, 0), **FEET)
DRIVEN_IN = spade(0, (0.12, -0.06, 0.74), (0.20, -0.90, 0.40), (0, -0.40, -0.92), higher=0.36, hips=(0.02, -0.19, 0.08), hips_turn=(26, 8, 0), chest=(28, 16, 0), head=(0, 0, 0), **FEET)
PRISED = spade(0, (0.24, 0.42, 1.00), (0.46, -0.44, 0.77), (0, -0.87, -0.50), higher=0.20, hips=(0.02, -0.14, 0.06), hips_turn=(18, 14, 0), chest=(18, 26, 0), head=(0, 0, 0), **FEET)
CARRIED_OVER = spade(0, (0.50, 0.70, 0.90), (0.74, -0.06, 0.66), (0, -1, 0), hips=(0.02, -0.08, 0.03), hips_turn=(6, 16, 0), chest=(6, 30, 0), head=(4, 4, 0), **FEET)
TIPPED = spade(0, (0.72, 0.62, 0.80), (0.86, -0.12, 0.50), (0.30, 0.25, -0.92), hips=(0.03, -0.10, 0.05), hips_turn=(8, 20, 0), chest=(8, 36, 0), head=(4, 4, 0), **FEET)
SHAKEN_OFF = spade(0, (0.72, 0.53, 0.80), (0.86, -0.22, 0.48), (0.30, 0.20, -0.93), hips=(0.03, -0.11, 0.05), hips_turn=(9, 21, 0), chest=(10, 37, 0), head=(4, 4, 0), **FEET)

AT_THE_GRAVE = Moment(0, grip=(-0.25, -0.44, 0.20), along=(0.05, 0.75, 0.65), up=(0, 0.65, -0.75), left_at=(0.03, -0.25, 0.24), left_along=(0.2, 0.95, 0.2), chest=(0, 9, 0), head=(0, 24, 0))
"""Head bowed, the left hand on the heart, the bell in the right one before the hip."""
BLESSING = replace(AT_THE_GRAVE, chest=(-6, 3, 0), head=(2, 10, 0), left_along=(0.05, 1.0, 0.25))
"""The eyes on the grave while the left hand draws a cross over it."""
RUNG = replace(AT_THE_GRAVE, left_at=(0.06, -0.24, 0.27), chest=(6, 5, 0), head=(0, 16, 0))
BELL_UP, BELL_DOWN = {"grip": (-0.24, -0.22, 0.36), "along": (0.05, 0.95, 0.25), "up": (0, 0.25, -0.95)}, {"grip": (-0.24, -0.30, 0.38), "along": (0.05, 0.45, 0.90), "up": (0, 0.90, -0.45)}
"""The two ends of a ring of the bell."""

MOVES = {
    # As long as `shovel`, with the spade in the earth, up with it and rid of it at the same moments: `graveWork.ts` moves the earth by those.
    "dig": Move(
        (
            READY,
            replace(RAISED, at=0.34),
            replace(DRIVEN_IN, at=0.62),
            replace(DRIVEN_IN, at=0.76),
            replace(PRISED, at=1.04),
            replace(CARRIED_OVER, at=1.42),
            replace(TIPPED, at=1.66),
            replace(SHAKEN_OFF, at=1.80),
            replace(TIPPED, at=1.96),
        ),
        "idle",
        seconds=2.6,
        still=True,
        follows=0,
        keeps_head=0.3,
        blade=False,
    ),
    "shovel": Move(
        (
            EMPTY,
            replace(DRAWN_BACK, at=0.32),
            replace(IN_THE_HEAP, at=0.62),
            replace(IN_THE_HEAP, at=0.74),
            replace(LEVERED, at=1.02),
            replace(SWUNG, at=1.42),
            replace(THROWN, at=1.66),
            replace(SHAKEN, at=1.80),
            replace(THROWN, at=1.96),
        ),
        "idle",
        seconds=2.6,
        still=True,
        follows=0,
        keeps_head=0.3,
        blade=False,
    ),
    "bless": Move(
        (
            AT_THE_GRAVE,
            replace(BLESSING, at=0.7, left_at=(0.08, 0.16, 0.38)),
            replace(BLESSING, at=1.4, left_at=(0.08, -0.26, 0.44)),
            replace(BLESSING, at=1.9, left_at=(0.18, -0.04, 0.44)),
            replace(BLESSING, at=2.3, left_at=(0.34, -0.03, 0.38)),
            replace(BLESSING, at=3.0, left_at=(-0.08, -0.03, 0.42)),
            replace(BLESSING, at=3.4, left_at=(0.08, -0.12, 0.38)),
            replace(RUNG, at=4.0, **BELL_UP),
            replace(RUNG, at=4.3, **BELL_DOWN),
            replace(RUNG, at=4.6, **BELL_UP),
            replace(RUNG, at=4.9, **BELL_DOWN),
            replace(RUNG, at=5.2, **BELL_UP),
            replace(AT_THE_GRAVE, at=6.0),
        ),
        "idle",
        seconds=6.6,
        follows=0,
        keeps_head=0.6,
        one_hand=True,
    ),
}
