"""What everyone does now and then as they stand about, whatever they hold, so that a band isn't a row of the same figure:
rests on one leg, and looks round. Each joins the way its figure stands idle, so the game plays them between breaths."""
from dataclasses import replace
from typing import Any

from motion import Moment, Move

SECONDS = 5.0
"""How long each lasts: two breaths of the library's `idle` under it, so that the breathing goes on without a jump."""
ON_ONE_LEG = {"hips": (0.055, -0.010, -0.01), "hips_turn": (9, 0, 7), "chest": (-11, 3, -11), "head": (-14, 7, 5), "right_foot": (0.07, 0, 0.07), "feet_turn": (0, -16)}
"""The weight on the left leg, the right one loose and drawn in ahead of it, the back bent over the hip that is up."""
SUNK = ON_ONE_LEG | {"hips": (0.055, -0.018, -0.01), "chest": (-10, 7, -10), "head": (12, 12, 3)}
"""The same a moment later, eyes gone from one thing on the ground to another."""
STEPPING = {"hips": (0.040, -0.004, -0.005), "hips_turn": (4, 0, 3), "chest": (-5, 1, -5), "head": (-5, 3, 2), "right_foot": (0.035, 0.045, 0.035), "feet_turn": (0, -8)}
"""The right foot on its way there or back, off the ground."""
LEFTWARD = {"hips_turn": (6, 0, 0), "chest": (16, -2, 0), "head": (42, -4, 0)}
RIGHTWARD = {"hips_turn": (-6, 0, 0), "chest": (-15, 0, 0), "head": (-40, 3, 0)}


def shift(idle: str, rest: Moment, eased: Moment | None = None, **held: Any) -> Move:
    """From standing `idle`, on both legs, to one leg for a while, and back. What is held is as at rest, or as in `eased`."""
    eased = eased or rest
    return Move(
        (
            rest,
            replace(eased, at=0.55, **STEPPING),
            replace(eased, at=1.0, **ON_ONE_LEG),
            replace(eased, at=2.4, **SUNK),
            replace(eased, at=3.8, **ON_ONE_LEG),
            replace(rest, at=4.35, **STEPPING),
        ),
        "idle",
        idle,
        seconds=SECONDS,
        **held,
    )


def look(idle: str, rest: Moment, **held: Any) -> Move:
    """From standing `idle`, a look over one shoulder, then over the other."""
    return Move(
        (
            rest,
            replace(rest, at=0.9, **LEFTWARD),
            replace(rest, at=1.9, **LEFTWARD),
            replace(rest, at=2.8, **RIGHTWARD),
            replace(rest, at=3.9, **RIGHTWARD),
        ),
        "idle",
        idle,
        seconds=SECONDS,
        **held,
    )
