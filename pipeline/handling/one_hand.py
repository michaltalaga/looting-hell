"""Things held in one hand: stabbed with, chopped with or swung. The other hand is free, or holds a thing of its own."""
from dataclasses import replace

from motion import Moment, Move
from standing import look, shift
from struck import hit

STANCE = {"hips": (0, -0.07, 0), "left_foot": (0.02, 0, 0.10), "right_foot": (-0.02, 0, -0.08)}
GUARD = Moment(0, grip=(-0.24, -0.26, 0.26), along=(0.10, 0.80, 0.60), up=(0, 0.6, -0.8), chest=(-14, 8, 0), **STANCE)
"""On guard: the thing up before the right shoulder, the left hand ahead."""
BARRED = replace(GUARD, grip=(-0.14, 0.0, 0.36), along=(0.85, 0.50, 0.15), up=(-0.5, 0.85, 0), chest=(-6, -2, 0), left_at=(0.18, -0.30, 0.22))
"""The thing held across before the face, against a blow."""
DRAWN_BACK = (0.31, -0.45, -0.10)
"""The left hand of one who strikes: behind the hip, the arm nearly straight, against the weight of the blow."""
FLUNG = Moment(0, grip=(-0.42, -0.16, 0.10), along=(-0.55, 0.55, 0.60), up=(0, 0.7, -0.7), left_at=(0.40, -0.12, 0.16))
"""Both arms thrown out by a blow."""
CLUTCHING = Moment(0, grip=(-0.26, -0.44, 0.12), along=(-0.15, 0.10, 1), up=(0, 1, -0.1), left_at=(0.00, -0.30, 0.20))
"""The left hand on the wound, the thing in the right one hanging."""
AT_REST = replace(GUARD, at=0, right_on=0, left_on=0, chest=(0, 0, 0), hips=(0, 0, 0), left_foot=(0, 0, 0), right_foot=(0, 0, 0))


def strike(*moments: Moment, seconds: float) -> Move:
    """From standing at rest, through these moments, and back."""
    return Move((AT_REST, *moments, replace(AT_REST, at=seconds)), "idle", seconds=seconds, still=True, follows=0, one_hand=True, loops=False)


MOVES = {
    "idle-shift": shift("idle", AT_REST, follows=0, one_hand=True),
    "idle-look": look("idle", AT_REST, follows=0, one_hand=True),
    "one-hand-ready": Move((GUARD,), "idle", follows=0, one_hand=True),
    "one-hand-stab": strike(
        replace(GUARD, at=0.34, grip=(-0.28, -0.34, 0.02), along=(0.12, 0.05, 1), up=(0, 1, 0), chest=(-34, 4, 0), hips=(0, -0.07, -0.05), left_at=(0.16, -0.16, 0.36)),
        replace(GUARD, at=0.58, grip=(-0.02, -0.10, 0.52), along=(0.03, 0.06, 1), up=(0, 1, 0), chest=(26, 16, 0), hips=(0, -0.13, 0.12), left_foot=(0.02, 0, 0.34), left_at=DRAWN_BACK),
        replace(GUARD, at=0.66, grip=(-0.03, -0.11, 0.49), along=(0.03, 0.04, 1), up=(0, 1, 0), chest=(24, 16, 0), hips=(0, -0.13, 0.11), left_foot=(0.02, 0, 0.34), left_at=DRAWN_BACK),
        replace(GUARD, at=0.92),
        seconds=1.25,
    ),
    "one-hand-chop": strike(
        replace(GUARD, at=0.38, grip=(-0.24, 0.24, -0.02), along=(0.05, 0.55, -0.85), up=(0, -0.85, -0.55), chest=(-26, -10, 0), hips=(0, -0.04, -0.05), left_foot=(0.02, 0.05, 0.10), left_at=(0.14, -0.10, 0.38)),
        replace(GUARD, at=0.50, grip=(-0.18, 0.22, 0.32), along=(0.03, 0.80, 0.60), up=(0, 0.6, -0.8), chest=(-6, 10, 0), hips=(0, -0.08, 0.05), left_foot=(0.02, 0.02, 0.28), left_at=(0.26, -0.40, 0.16)),
        replace(GUARD, at=0.60, grip=(-0.08, -0.08, 0.50), along=(0.02, 0.06, 1), up=(0, 1, 0), chest=(16, 26, 0), hips=(0, -0.14, 0.11), left_foot=(0.02, 0, 0.34), left_at=DRAWN_BACK),
        replace(GUARD, at=0.72, grip=(0.02, -0.40, 0.36), along=(0.10, -0.60, 0.8), up=(0, 0.8, 0.6), chest=(24, 32, 0), hips=(0, -0.16, 0.11), left_foot=(0.02, 0, 0.34), left_at=DRAWN_BACK),
        replace(GUARD, at=1.0),
        seconds=1.35,
    ),
    "one-hand-swing": strike(
        replace(GUARD, at=0.36, grip=(-0.40, 0.02, -0.08), along=(-0.45, 0.65, -0.6), up=(-0.6, 0.0, -0.8), chest=(-40, -2, 0), hips=(0, -0.05, -0.05), left_foot=(0.02, 0.04, 0.10), left_at=(0.12, -0.12, 0.38)),
        replace(GUARD, at=0.50, grip=(-0.36, -0.02, 0.28), along=(-0.50, 0.45, 0.74), up=(-0.7, 0, -0.7), chest=(-14, 8, 0), hips=(0, -0.09, 0.04), left_foot=(0.02, 0.02, 0.26), left_at=(0.26, -0.40, 0.16)),
        replace(GUARD, at=0.60, grip=(-0.06, -0.08, 0.50), along=(0.0, 0.04, 1), up=(-1, 0.1, 0), chest=(18, 16, 0), hips=(0, -0.12, 0.10), left_foot=(0.02, 0, 0.32), left_at=DRAWN_BACK),
        replace(GUARD, at=0.73, grip=(0.16, -0.16, 0.36), along=(0.65, 0.05, 0.75), up=(-0.45, 0.1, 0.9), chest=(34, 16, 0), hips=(0, -0.13, 0.10), left_foot=(0.02, 0, 0.32), left_at=DRAWN_BACK),
        replace(GUARD, at=1.0),
        seconds=1.35,
    ),
    "one-hand-block": strike(
        replace(BARRED, at=0.22),
        replace(BARRED, at=0.42, grip=(-0.12, -0.02, 0.30), chest=(-6, -8, 0), hips=(0, -0.13, -0.05)),
        replace(BARRED, at=0.70),
        seconds=1.1,
    ),
    "one-hand-hit": hit(AT_REST, FLUNG, CLUTCHING, one_hand=True),
}
