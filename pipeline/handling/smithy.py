"""What is done at an anvil: a piece of iron is held on it with tongs and beaten."""
from dataclasses import replace
from typing import Any

import numpy as np

from motion import Moment, Move, Way

STRUCK = (-0.02, 0.85, 0.72)
"""Where the hammer comes down, from the point between the feet: on what lies on the anvil, three centimetres over its face, as such pieces are thick. The game lays that there (`presentation/camp/road/anvilWork.ts`)."""
HEAD, FACE = 0.36, 0.095
"""How far from a hammer's own grip the middle of its head is, and how far under that the face it strikes with, in metres."""
SLANTED = 0.024
"""So much higher than reckoned the head comes out, as the fist closes round the handle at a slant."""
TONGS = (0.25, 0.97, 0.37)
"""Where the left hand is, on the ends of the tongs."""


def swung(at: float, face: Way, along: Way, down: Way, **body: Any) -> Moment:
    """The hammer's face here, counted from between the feet, its handle pointing there from the hand and the face looking down that way."""
    handle = np.array(along) / np.linalg.norm(along)
    up = -np.array(down, float)
    up -= handle * (up @ handle)
    up /= np.linalg.norm(up)
    grip = np.array(face) + up * (FACE - SLANTED) - handle * HEAD
    return Moment(at, grip=tuple(grip.tolist()), along=tuple(handle.tolist()), up=tuple(up.tolist()), left_at=TONGS, left_along=tuple(np.subtract(STRUCK, TONGS).tolist()), from_ground=1, **STANCE | body)


STANCE = {"left_foot": (0.06, 0, 0.13), "right_foot": (-0.07, 0, -0.10), "feet_turn": (12, -18), "head": (0, 22, 0)}
"""The left foot ahead, the eyes on the work."""
ON_IT = swung(0, STRUCK, (0.30, -0.06, 0.95), (0, -1, 0), hips=(0, -0.10, 0.02), hips_turn=(4, 6, 0), chest=(10, 18, 0))
"""The blow lands flat on the work."""
OFF_IT = swung(0, (-0.03, 0.96, 0.70), (0.26, 0.16, 0.95), (0, -1, 0.1), hips=(0, -0.09, 0.02), hips_turn=(3, 5, 0), chest=(6, 16, 0))
"""It springs back a little by itself."""
LIFTED = swung(0, (-0.18, 1.62, 0.34), (0.06, 0.86, 0.10), (0.05, 0.1, 1), hips=(0, -0.05, -0.02), hips_turn=(-6, 2, 0), chest=(-16, 5, 0))
"""The hammer up beside the head, the right shoulder drawn back."""
COMING_DOWN = swung(0, (-0.10, 1.38, 0.66), (0.16, 0.62, 0.76), (0, -0.6, 0.8), hips=(0, -0.08, 0.01), hips_turn=(0, 4, 0), chest=(2, 13, 0))
TAPPED = swung(0, (0.0, 0.86, 0.74), (0.28, -0.04, 0.95), (0, -1, 0), hips=(0, -0.09, 0.02), hips_turn=(4, 6, 0), chest=(9, 17, 0))

MOVES = {
    # Two full blows, then a light one off the work, as smiths keep time.
    "hammer": Move(
        (
            LIFTED,
            replace(COMING_DOWN, at=0.16),
            replace(ON_IT, at=0.24),
            replace(OFF_IT, at=0.34),
            replace(LIFTED, at=0.92),
            replace(LIFTED, at=1.0),
            replace(COMING_DOWN, at=1.16),
            replace(ON_IT, at=1.24),
            replace(OFF_IT, at=1.34),
            replace(TAPPED, at=1.50),
            replace(OFF_IT, at=1.62),
            replace(LIFTED, at=2.20),
        ),
        "idle",
        seconds=2.3,
        still=True,
        follows=0,
        keeps_head=0.4,
        one_hand=True,
    ),
}
