"""A long gun, held in both hands: the right on the neck of its stock, the left under its barrel."""
from dataclasses import replace
from typing import Any

from both_hands import dodge, falls, get_up, knockback
from jog import JOG
from motion import Drop, Moment, Move
from standing import look, shift
from struck import hit

FORE = 0.40
NECK_TILT = 35
CARRIED = Moment(0, grip=(-0.17, -0.36, 0.22), along=(0.52, 0.78, 0.30), up=(-0.45, -0.05, 0.9), left=FORE)
"""Across the chest, its muzzle up over the left shoulder."""
SHOULDERED = Moment(0, grip=(-0.15, 0.0, 0.33), along=(0.05, 0.0, 1), up=(0, 1, 0), left=FORE, chest=(-22, 6, 0), hips_turn=(-12, 0, 0), head=(0, 8, 14), hips=(0, -0.03, 0.02), left_foot=(0, 0, 0.08))
SLOPED = Moment(0, grip=(-0.15, -0.17, 0.27), along=(-0.02, 0.62, -0.78), up=(0, 0.78, 0.62), left_on=0)
"""On the right shoulder, as on a march."""

MUZZLE = 1.02
STOOD = Moment(0, grip=(-0.04, -0.38, 0.27), along=(0.0, 1, 0.08), up=(0, -0.08, 1), left=0.62, stands=1, chest=(-4, 10, 0), head=(0, 14, 0))
"""Its butt on the ground before the feet, its muzzle up, to be loaded."""
AT_POUCH = (0.24, 0.0, -0.14)

HELD: dict[str, Any] = {"blade": False, "tilt": NECK_TILT}


def carried(kind: str, fore: float, **held: Any) -> dict[str, Move]:
    """All that is done with what is shot from the shoulder but shooting and loading it: `fore` is how far from its neck the left hand holds it."""
    held = HELD | held
    across, shouldered, sloped = (replace(moment, left=fore) for moment in (CARRIED, SHOULDERED, SLOPED))
    return {
        f"{kind}-idle": Move((across,), "idle", **held),
        f"{kind}-idle-shift": shift(f"{kind}-idle", across, **held),
        f"{kind}-idle-look": look(f"{kind}-idle", across, **held),
        f"{kind}-walk": Move((across,), "walk", follows=0.5, **held),
        f"{kind}-run": Move((across,), JOG, follows=0.3, **held),
        f"{kind}-carry": Move((sloped,), "walk", **held),
        f"{kind}-aim": Move((shouldered,), "idle", follows=0, **held),
        f"{kind}-death": Move(
            (across, replace(across, at=0.45), replace(across, at=0.8, right_on=0, left_on=0)),
            "death",
            drops=Drop(0.5, 1.05, (-0.62, 0.03, 0.05), (0.35, 0, 1), (1, 0, -0.35)),
            loops=False,
            **held,
        ),
        **falls(kind, across, **held),
        f"{kind}-hit": hit(across, across, across, **held),
        f"{kind}-dodge": dodge(across, across, **held),
        f"{kind}-knockback": knockback(across, **held),
        f"{kind}-get-up": get_up(across, across, **held),
    }


SHOT = 0.98
"""When it goes off, in seconds from the start of the move."""

MOVES = carried("gun", FORE) | {
    "gun-shoot": Move(
        (
            CARRIED,
            replace(SHOULDERED, at=0.38, grip=(-0.15, -0.02, 0.26), along=(0.08, 0.42, 0.90), up=(0, 0.90, -0.42)),
            replace(SHOULDERED, at=0.52, grip=(-0.15, -0.01, 0.29), along=(0.06, 0.30, 0.95), up=(0, 0.95, -0.30)),
            replace(SHOULDERED, at=0.62),
            # Held still while she takes aim, so that the shot is waited for.
            replace(SHOULDERED, at=SHOT),
            replace(SHOULDERED, at=SHOT + 0.07, grip=(-0.15, 0.04, 0.24), along=(0.05, 0.16, 1), chest=(-26, -4, 0), hips=(0, -0.03, -0.02)),
            replace(SHOULDERED, at=SHOT + 0.33, grip=(-0.15, 0.0, 0.29), chest=(-22, 4, 0)),
            replace(CARRIED, at=1.75),
        ),
        "idle",
        seconds=1.75,
        still=True,
        follows=0,
        loops=False,
        **HELD,
    ),
    "gun-reload": Move(
        (
            CARRIED,
            replace(STOOD, at=0.5),
            replace(STOOD, at=0.95, left=0.6, aside=AT_POUCH, head=(8, 22, 0)),
            replace(STOOD, at=1.1, left=0.6, aside=AT_POUCH, head=(8, 22, 0)),
            replace(STOOD, at=1.55, left=MUZZLE),
            replace(STOOD, at=1.75, left=MUZZLE + 0.05),
            replace(STOOD, at=1.95, left=MUZZLE - 0.12, chest=(-4, 13, 0)),
            replace(STOOD, at=2.2, left=MUZZLE + 0.08),
            replace(STOOD, at=2.4, left=MUZZLE - 0.12, chest=(-4, 14, 0)),
            replace(STOOD, at=2.65, left=MUZZLE + 0.08),
            replace(STOOD, at=2.85, left=MUZZLE - 0.12, chest=(-4, 14, 0)),
            replace(STOOD, at=3.15),
            replace(CARRIED, at=3.7),
        ),
        "idle",
        seconds=3.7,
        still=True,
        follows=0,
        loops=False,
        foot=-0.3,
        **HELD,
    ),
}
