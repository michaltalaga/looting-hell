"""A bow, held in the left hand by its middle; the right one takes arrows from the quiver on the back and pulls the string."""
from dataclasses import replace
from typing import Any

from both_hands import dodge, falls, get_up, knockback
from jog import JOG
from motion import Drop, Missile, Moment, Move
from standing import look, shift
from struck import hit

BRACED, DRAWN = 0.16, 0.62
"""How far behind the grip the string is at rest and at full draw, in metres."""
LOWERED = Moment(0, grip=(0.31, -0.50, 0.12), along=(0.10, 0.88, 0.46), up=(0.05, 0.46, -0.88), right_on=0)
"""Hanging at the left side, its string to the rear, the right hand free."""
SIDEWAYS = {"hips_turn": (-38, 0, 0), "chest": (-34, 0, 0), "left_foot": (0.03, 0, 0.14), "right_foot": (-0.06, 0, -0.14), "feet_turn": (0, -48)}
"""The left side to the target, as an archer stands."""
AT_CHEEK = Moment(0, grip=(0.03, 0.045, 0.70), along=(-0.12, 1, 0.02), up=(0, 0, -1), draw=DRAWN, on_string=1, hips=(0, -0.03, 0.03), head=(0, 2, 6), **SIDEWAYS)
"""At full draw, the string at the cheek."""
AT_QUIVER = {"left_at": (-0.17, 0.10, -0.15), "left_along": (0.6, 0.6, 0.5)}
"""The right hand over its shoulder, on the feathers of an arrow."""
LET_GO = {"left_at": (-0.16, 0.06, -0.16), "left_along": (0.2, 0.9, 0.3)}
"""The right hand flown back from the string."""

TAKEN, LAID, SHOT = 0.40, 0.75, 1.40

HELD: dict[str, Any] = {"bow": True}

MOVES = {
    "bow-idle": Move((LOWERED,), "idle", **HELD),
    "bow-idle-shift": shift("bow-idle", LOWERED, **HELD),
    "bow-idle-look": look("bow-idle", LOWERED, **HELD),
    "bow-walk": Move((replace(LOWERED, along=(0.13, 0.78, 0.62), up=(0.05, 0.62, -0.78)),), "walk", follows=0.5, **HELD),
    "bow-run": Move((replace(LOWERED, grip=(0.32, -0.42, 0.20), along=(0.10, 0.70, 0.70), up=(0.05, 0.70, -0.70)),), JOG, follows=0.3, **HELD),
    "bow-aim": Move((AT_CHEEK,), "idle", follows=0, missile=Missile(-1, -1, 1e6), **HELD),
    "bow-death": Move(
        (LOWERED, replace(LOWERED, at=0.45), replace(LOWERED, at=0.8, left_on=0)),
        "death",
        drops=Drop(0.5, 1.05, (0.72, 0.03, 0.05), (0.25, 0, 1), (0.97, 0.05, -0.25)),
        loops=False,
        **HELD,
    ),
    **falls("bow", LOWERED, **HELD),
    "bow-hit": hit(LOWERED, LOWERED, LOWERED, **HELD),
    "bow-dodge": dodge(LOWERED, LOWERED, **HELD),
    "bow-knockback": knockback(LOWERED, **HELD),
    "bow-get-up": get_up(LOWERED, LOWERED, **HELD),
    "bow-shoot": Move(
        (
            LOWERED,
            replace(LOWERED, at=0.34, grip=(0.22, -0.30, 0.36), along=(0.10, 0.95, 0.20), up=(0, 0.20, -0.95), right_on=1, hips_turn=(-14, 0, 0), chest=(-12, 0, 4), **AT_QUIVER),
            replace(LOWERED, at=TAKEN + 0.02, grip=(0.21, -0.28, 0.38), along=(0.08, 0.97, 0.15), up=(0, 0.15, -0.97), right_on=1, hips_turn=(-18, 0, 0), chest=(-14, 0, 4), **AT_QUIVER),
            replace(AT_CHEEK, at=0.58, grip=(0.12, -0.18, 0.46), on_string=0.35, draw=BRACED, head=(0, 6, 4), left_at=(-0.22, 0.06, 0.16), left_along=(0.1, 0.9, 0.4)),
            replace(AT_CHEEK, at=LAID, grip=(0.08, -0.14, 0.50), draw=BRACED, head=(0, 10, 4), **LET_GO),
            replace(AT_CHEEK, at=0.85, grip=(0.06, -0.06, 0.56), draw=0.20, head=(0, 6, 4), **LET_GO),
            replace(AT_CHEEK, at=1.12, **LET_GO),
            replace(AT_CHEEK, at=SHOT - 0.02, **LET_GO),
            replace(AT_CHEEK, at=SHOT + 0.10, grip=(0.02, 0.03, 0.72), along=(-0.10, 0.96, 0.26), up=(0, 0.26, -0.96), on_string=0, **LET_GO),
            replace(AT_CHEEK, at=SHOT + 0.35, grip=(0.03, 0.01, 0.70), along=(-0.08, 0.95, 0.30), up=(0, 0.30, -0.95), on_string=0, **LET_GO),
            replace(LOWERED, at=2.1),
        ),
        "idle",
        seconds=2.1,
        still=True,
        follows=0,
        loops=False,
        missile=Missile(TAKEN, LAID, SHOT),
        **HELD,
    ),
}
