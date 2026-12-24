"""What everyone with a weapon for both hands does alike, never letting go of it: hops out of the way, is knocked down, gets up."""
from dataclasses import replace

from motion import Moment, Move

STILL = {"hips": (0, 0, 0), "hips_turn": (0, 0, 0), "chest": (0, 0, 0), "head": (0, 0, 0), "left_foot": (0, 0, 0), "right_foot": (0, 0, 0)}
"""The body as the library's move has it."""


def dodge(rest: Moment, guard: Moment, **held: object) -> Move:
    """From rest, a hop back with the weapon on guard, and a step forward again."""
    return Move(
        (
            rest,
            replace(guard, at=0.16, **STILL | {"hips": (0, -0.14, 0.04), "chest": (0, 12, 0)}),
            replace(guard, at=0.32, **STILL | {"hips": (0, 0.0, -0.24), "chest": (0, 16, 0), "left_foot": (0.02, 0.12, -0.04), "right_foot": (-0.02, 0.10, -0.32)}),
            replace(guard, at=0.46, **STILL | {"hips": (0, -0.17, -0.38), "chest": (0, 22, 0), "left_foot": (0.02, 0, -0.20), "right_foot": (-0.02, 0, -0.52)}),
            replace(guard, at=0.68, **STILL | {"hips": (0, -0.12, -0.36), "chest": (0, 14, 0), "left_foot": (0.02, 0, -0.20), "right_foot": (-0.02, 0, -0.52)}),
            replace(guard, at=0.86, **STILL | {"hips": (0, -0.09, -0.24), "chest": (0, 10, 0), "left_foot": (0.02, 0.06, -0.08), "right_foot": (-0.02, 0, -0.50)}),
            replace(guard, at=1.04, **STILL | {"hips": (0, -0.05, -0.08), "chest": (0, 6, 0), "right_foot": (-0.02, 0.07, -0.20)}),
            replace(rest, at=1.3),
        ),
        "idle",
        seconds=1.3,
        still=True,
        follows=0,
        loops=False,
        **held,
    )


def knockback(hugged: Moment, **held: object) -> Move:
    """Thrown on the back, the weapon held to the chest."""
    return Move((hugged,), "knockback", loops=False, **held)


def get_up(hugged: Moment, rest: Moment, **held: object) -> Move:
    """Up from the back, one hand on the ground and the other round the weapon, until it is as at rest."""
    freed = replace(hugged, left_on=0)
    return Move((hugged, replace(freed, at=0.3), replace(freed, at=0.95), replace(rest, at=1.53)), "get-up", loops=False, **held)
