"""A long weapon on a pole, its blade far ahead of the hands: the right hand behind, the left one ahead."""
from dataclasses import replace
from typing import Any

from both_hands import dodge, falls, get_up, knockback
from jog import JOG
from motion import Drop, Moment, Move
from standing import look, shift
from struck import hit

AHEAD_OF_IT = 0.46
STOOD = Moment(0, grip=(-0.33, -0.22, 0.14), along=(0.0, 1, 0.03), up=(0, 0.03, -1), stands=1, left_on=0)
"""Upright at his side, its foot on the ground."""
LEANT_ON = Moment(0, grip=(-0.17, -0.31, 0.27), along=(-0.03, 1, -0.10), up=(0, -0.10, -1), stands=1, left=0.49)
"""Upright before him, its foot on the ground, both hands on it one over the other."""
CARRIED = Moment(0, grip=(-0.24, -0.46, 0.08), along=(0.24, 0.62, 0.75), up=(0, 0.75, -0.62), left=AHEAD_OF_IT)
"""Slanting up ahead of him."""
SLOPED = Moment(0, grip=(-0.16, -0.20, 0.27), along=(-0.03, 0.55, -0.83), up=(0, 0.83, 0.55), slide=-0.25, left_on=0)
"""On the right shoulder, as on a march."""
STANCE = {"hips": (0, -0.09, 0), "left_foot": (0.02, 0, 0.16), "right_foot": (-0.02, 0, -0.10)}
LEVELLED = Moment(0, grip=(-0.22, -0.44, 0.10), along=(0.16, 0.20, 0.97), up=(0, 0.97, -0.2), left=AHEAD_OF_IT, chest=(-18, 8, 0), **STANCE)

HUGGED = Moment(0, grip=(-0.20, -0.36, 0.22), along=(0.80, 0.60, 0.05), up=(-0.6, 0.8, 0), left=0.40)
"""Held slantwise to the chest."""

HELD: dict[str, Any] = {"foot": -0.75}

MOVES = {
    "pole-idle": Move((STOOD,), "idle", follows=0, **HELD),
    "pole-idle-shift": shift("pole-idle", STOOD, LEANT_ON, follows=0, **HELD),
    "pole-idle-look": look("pole-idle", STOOD, follows=0, **HELD),
    "pole-ready": Move((LEVELLED,), "idle", follows=0, **HELD),
    "pole-walk": Move((CARRIED,), "walk", follows=0.4, **HELD),
    "pole-run": Move((CARRIED,), JOG, follows=0.25, **HELD),
    "pole-carry": Move((SLOPED,), "walk", **HELD),
    "pole-death": Move(
        (STOOD, replace(STOOD, at=0.4), replace(STOOD, at=0.75, right_on=0)),
        "death",
        follows=0,
        drops=Drop(0.4, 1.25, (-0.75, 0.03, -0.1), (-0.15, 0, 1), (1, 0, 0.15)),
        loops=False,
        **HELD,
    ),
    **falls("pole", STOOD, follows=0, **HELD),
    "pole-hit": hit(STOOD, CARRIED, HUGGED, **HELD),
    "pole-dodge": dodge(STOOD, LEVELLED, **HELD),
    "pole-knockback": knockback(HUGGED, **HELD),
    "pole-get-up": get_up(HUGGED, STOOD, **HELD),
    "pole-attack": Move(
        (
            STOOD,
            replace(LEVELLED, at=0.22, grip=(-0.24, -0.20, 0.16), along=(0.15, 0.9, 0.3), up=(0, 0.3, -0.9)),
            replace(LEVELLED, at=0.42, grip=(-0.18, 0.00, 0.25), along=(0.05, 0.92, -0.38), up=(0, -0.38, -0.92), left=0.30, chest=(-22, -8, 0), hips=(0, -0.05, -0.05), left_foot=(0.02, 0.04, 0.10)),
            replace(LEVELLED, at=0.60, grip=(-0.12, -0.24, 0.24), along=(0.05, -0.03, 1), up=(0, 1, 0.03), left=0.27, chest=(-10, 24, 0), hips=(0, -0.14, 0.10), left_foot=(0.02, 0, 0.34)),
            replace(LEVELLED, at=0.72, grip=(-0.12, -0.36, 0.17), along=(0.09, -0.40, 0.9), up=(0, 0.9, 0.40), left=0.27, chest=(-8, 30, 0), hips=(0, -0.17, 0.10), left_foot=(0.02, 0, 0.34)),
            replace(LEVELLED, at=1.0),
            replace(STOOD, at=1.35),
        ),
        "idle",
        seconds=1.35,
        still=True,
        follows=0,
        loops=False,
        **HELD,
    ),
    "pole-block": Move(
        (
            STOOD,
            replace(LEVELLED, at=0.25, grip=(-0.27, 0.02, 0.31), along=(1, 0.18, 0.0), up=(-0.18, 1, 0), left=0.48, chest=(0, -4, 0)),
            replace(LEVELLED, at=0.45, grip=(-0.27, 0.0, 0.26), along=(1, 0.18, 0.0), up=(-0.18, 1, 0), left=0.48, chest=(0, -10, 0), hips=(0, -0.13, -0.05)),
            replace(LEVELLED, at=0.75, grip=(-0.27, 0.02, 0.31), along=(1, 0.18, 0.0), up=(-0.18, 1, 0), left=0.48, chest=(0, -4, 0)),
            replace(STOOD, at=1.2),
        ),
        "idle",
        seconds=1.2,
        still=True,
        follows=0,
        loops=False,
        **HELD,
    ),
}
