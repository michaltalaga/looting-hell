"""A sword for two hands: the right under its guard, the left at its pommel."""
from dataclasses import replace

from both_hands import dodge, falls, get_up, knockback
from jog import JOG
from motion import Drop, Moment, Move
from standing import look, shift
from struck import hit

POMMEL = -0.16
SLOPED = Moment(0, grip=(-0.13, -0.24, 0.27), along=(-0.10, 0.66, -0.74), up=(0, 0.74, 0.66), left=POMMEL)
"""On the right shoulder."""
STANCE = {"hips": (0, -0.08, 0), "left_foot": (0.02, 0, 0.14), "right_foot": (-0.02, 0, -0.08)}
RAISED = Moment(0, grip=(-0.05, -0.32, 0.36), along=(0.08, 0.72, 0.68), up=(0, 0.68, -0.72), left=POMMEL, chest=(-10, 6, 0), **STANCE)
"""On guard, its point toward the foe's face."""
HUGGED = Moment(0, grip=(-0.06, -0.36, 0.30), along=(0.25, 0.95, 0.15), up=(-0.95, 0.25, 0), left=POMMEL)
"""Held up before the chest."""
CLUTCHED = replace(HUGGED, grip=(-0.06, -0.30, 0.26))
"""Held up closer, where the hands still reach it with the back bent."""

MOVES = {
    "greatsword-idle": Move((SLOPED,), "idle"),
    "greatsword-idle-shift": shift("greatsword-idle", SLOPED),
    "greatsword-idle-look": look("greatsword-idle", SLOPED),
    "greatsword-ready": Move((RAISED,), "idle", follows=0),
    "greatsword-walk": Move((SLOPED,), "walk", follows=0.7),
    "greatsword-run": Move((replace(SLOPED, grip=(-0.11, -0.20, 0.25)),), JOG, follows=0.6),
    "greatsword-death": Move(
        (SLOPED, replace(SLOPED, at=0.45), replace(SLOPED, at=0.8, right_on=0, left_on=0)),
        "death",
        drops=Drop(0.5, 1.1, (-0.6, 0.03, -0.25), (-0.25, 0, 1), (1, 0, 0.25)),
        loops=False,
    ),
    **falls("greatsword", SLOPED),
    "greatsword-hit": hit(SLOPED, CLUTCHED, CLUTCHED),
    "greatsword-dodge": dodge(SLOPED, RAISED),
    "greatsword-knockback": knockback(HUGGED),
    "greatsword-get-up": get_up(HUGGED, SLOPED),
    "greatsword-attack": Move(
        (
            SLOPED,
            replace(RAISED, at=0.36, grip=(-0.17, 0.12, 0.06), along=(-0.35, 0.45, -0.82), up=(0.35, -0.7, -0.6), chest=(-34, -8, 0), hips=(0, -0.04, -0.06), left_foot=(0.02, 0.05, 0.10)),
            replace(RAISED, at=0.50, grip=(-0.10, 0.08, 0.32), along=(-0.35, 0.85, 0.35), up=(0.2, 0.4, -0.9), chest=(-14, 8, 0), hips=(0, -0.08, 0.04), left_foot=(0.02, 0.02, 0.28)),
            replace(RAISED, at=0.60, grip=(0.0, -0.18, 0.44), along=(0.0, -0.05, 1), up=(-0.45, 0.9, 0.05), chest=(12, 22, 0), hips=(0, -0.15, 0.10), left_foot=(0.02, 0, 0.36)),
            replace(RAISED, at=0.74, grip=(0.14, -0.46, 0.22), along=(0.62, -0.55, 0.55), up=(-0.6, 0.1, 0.75), chest=(34, 26, 0), hips=(0, -0.17, 0.10), left_foot=(0.02, 0, 0.36)),
            replace(RAISED, at=1.05),
            replace(SLOPED, at=1.4),
        ),
        "idle",
        seconds=1.4,
        still=True,
        follows=0,
        loops=False,
    ),
    "greatsword-block": Move(
        (
            SLOPED,
            replace(RAISED, at=0.25, grip=(-0.13, -0.04, 0.34), along=(0.9, 0.42, 0.10), up=(-0.4, 0.9, 0), chest=(-4, -4, 0)),
            replace(RAISED, at=0.45, grip=(-0.13, -0.06, 0.29), along=(0.9, 0.42, 0.10), up=(-0.4, 0.9, 0), chest=(-4, -10, 0), hips=(0, -0.12, -0.05)),
            replace(RAISED, at=0.75, grip=(-0.13, -0.04, 0.34), along=(0.9, 0.42, 0.10), up=(-0.4, 0.9, 0), chest=(-4, -4, 0)),
            replace(SLOPED, at=1.2),
        ),
        "idle",
        seconds=1.2,
        still=True,
        follows=0,
        loops=False,
    ),
}
