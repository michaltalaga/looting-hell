"""A crossbow, held as a gun is, with a bolt on it but for the moment between shooting and loading it."""
from dataclasses import replace

from gun import CARRIED, HELD, SHOULDERED, carried
from motion import ALWAYS, Missile, Moment, Move, Nut

FORE = 0.24
"""How far from its neck the left hand holds it, in metres."""
NUT = Nut(0.125, 0.044)
SLACK = 0.30
"""How far from its neck the middle of the string is while nothing pulls it, in metres."""
STANDS_ON = 0.53
"""How far before its neck its stirrup ends, in metres."""
ACROSS, SHOULDER = replace(CARRIED, left=FORE), replace(SHOULDERED, left=FORE)
STOOD = Moment(0, grip=(-0.02, STANDS_ON + 0.02, 0.47), along=(0.0, -1, 0.06), up=(0, 0.06, 1), left=FORE, from_ground=1, hips=(0, -0.24, -0.10), hips_turn=(0, 22, 0), chest=(0, 34, 0), head=(0, -12, 0))
"""Its stirrup on the ground before the feet, its top away from the body."""
OVER = {"aside": (0.0, 0.0, 0.05)}
AT_POUCH = (0.24, 0.10, -0.12)
SHOT = 0.80
LEVEL = {"along": (0.05, 0.0, 1), "up": (0, 1, 0)}

MOVES = carried("crossbow", FORE, nut=NUT, missile=ALWAYS) | {
    "crossbow-shoot": Move(
        (
            ACROSS,
            replace(SHOULDER, at=0.34, grip=(-0.15, -0.02, 0.26), along=(0.08, 0.42, 0.90), up=(0, 0.90, -0.42)),
            replace(SHOULDER, at=0.52),
            replace(SHOULDER, at=SHOT),
            replace(SHOULDER, at=SHOT + 0.07, grip=(-0.15, 0.015, 0.29), along=(0.05, 0.06, 1), chest=(-24, 1, 0)),
            replace(SHOULDER, at=1.05),
            replace(ACROSS, at=1.5),
        ),
        "idle",
        seconds=1.5,
        still=True,
        follows=0,
        loops=False,
        nut=NUT,
        missile=Missile(-1, -1, SHOT),
        **HELD,
    ),
    "crossbow-reload": Move(
        (
            ACROSS,
            replace(STOOD, at=0.45),
            replace(STOOD, at=0.75, aside=AT_POUCH, head=(14, 16, 0)),
            replace(STOOD, at=0.90, aside=AT_POUCH, head=(14, 16, 0)),
            replace(STOOD, at=1.25, left=SLACK, hips=(0, -0.30, -0.10), chest=(0, 46, 0), head=(0, -20, 0), **OVER),
            replace(STOOD, at=1.35, left=SLACK, hips=(0, -0.30, -0.10), chest=(0, 46, 0), head=(0, -20, 0), **OVER),
            replace(STOOD, at=1.85, left=NUT.along, hips=(0, -0.14, -0.08), hips_turn=(0, 16, 0), chest=(0, 24, 0), **OVER),
            replace(STOOD, at=2.0, left=NUT.along, hips=(0, -0.14, -0.08), hips_turn=(0, 16, 0), chest=(0, 24, 0), **OVER),
            replace(STOOD, at=2.3, from_ground=0, hips_turn=(0, 0, 0), grip=(-0.12, -0.34, 0.30), along=(0.35, -0.2, 0.9), up=(0, 0.95, 0.2), hips=(0, 0, 0), chest=(0, 6, 0)),
            replace(ACROSS, at=2.7),
        ),
        "idle",
        seconds=2.7,
        still=True,
        follows=0,
        loops=False,
        nut=NUT,
        missile=Missile(0.85, 1.30, float("inf"), pointing=(0.2, 0.9, 0.3)),
        **HELD,
    ),
}
