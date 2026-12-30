"""The desk of Hell's customs, with the stool of whoever sits at it. It is made from where their feet are, and seen from the other side of the desk: they look to the front."""
import numpy as np
from infernal.bits import page
from part import Part, Prop, Stain, moved, turned
from remains import rag, skull
from things import bench, candles, table
from timber import beam

DESK = (0.0, -0.37)
"""Where the desk's middle is, its near edge over the knees of whoever sits there (`pipeline/handling/customs.py` has their hands on it), in metres."""
LONG, WIDE, BOARD = 1.20, 0.62, 0.745
TOP = BOARD + 0.026
"""How high what lies on it lies."""
STOOL = 0.30
"""How far behind their feet they sit."""


def customs_desk() -> Prop:
    """A small table with a red cloth before it, as whatever is official has one: forms to fill in, forms that are filled in, a candle to melt the wax at."""
    x, y = DESK
    parts = table(DESK, LONG, 1, wide=WIDE, high=BOARD) + bench((0.0, STOOL), 0.56, 20)
    edge = y - WIDE / 2 - 0.015
    parts.append(rag(((-LONG / 2 + 0.05, edge, BOARD), (LONG / 2 - 0.05, edge, BOARD)), 0.44, "red_cloth", 30, 9, 4, 0.01, (0, 0, 0), 0.22, 0.02))
    parts.append(beam((-LONG / 2, edge, BOARD + 0.005), (LONG / 2, edge, BOARD + 0.005), 0.05, 0.03, "dark_wood", 31, (0, -1, 0), cuts=1, bend=0))
    # What is done, on the left of whoever sits there, and what is still to do, a good deal more of it, on their right.
    parts += papers(x + 0.42, y - 0.02, (0.045, 0.040), 40) + papers(x - 0.42, y - 0.04, (0.075, 0.060, 0.080, 0.055), 50)
    parts += [moved(page((0, 0, 0), 180, 0.27, 0.36, 60), (x - 0.02, y + 0.02, TOP + 0.006))]
    parts += candles([(x + 0.40, y - 0.21, TOP + 0.0)], 62)
    parts.append(skull((x - 0.40, y - 0.05, TOP + 0.37), 0.19, (-6, 0, -16), False, 200, seed=64))
    return Prop(parts, 512, mud=0.12, moss=0.0, shade_reach=0.2, keeps_middle=True, stains=(Stain("blood", (x - 0.02, y + 0.02, TOP), (0.07, 0.07, 0.03)), Stain("soot", (x + 0.40, y - 0.21, TOP + 0.1), (0.08, 0.08, 0.10))))


def papers(x: float, y: float, bundles: tuple[float, ...], seed: int) -> list[Part]:
    """Bundles of forms one on another, each tied up, none of them straight."""
    rng = np.random.default_rng(seed)
    made, high = [], TOP
    for index, thick in enumerate(bundles):
        turn, at = turned((0, 0, rng.uniform(-9, 9))), (x + rng.uniform(-0.02, 0.02), y + rng.uniform(-0.02, 0.02), high + thick / 2)
        made.append(moved(beam((-0.13, 0, 0), (0.13, 0, 0), 0.33, thick, "pages", seed + index, (0, 0, 1), 0, 0.03, 0), at, turn))
        made.append(moved(beam((-0.134, 0, 0), (0.134, 0, 0), 0.030, thick + 0.012, "red_cloth", seed + 10 + index, (0, 0, 1), 0, 0.0, 0), at, turn))
        high += thick
    return made
