"""What hangs beside the gate of Hell for whoever wants to go in."""
import numpy as np

from papers import stamped_wax
from part import Part, Prop, Stain, moved, sheet
from remains import beast_skull, chain, claw, nail, skull
from things import candles
from timber import beam
from walls import FRONT

SHEET = (0.0, 2.62, 1.52, 2.0)
"""The one sheet on it: where its middle and its top are, how wide and how tall it is, in metres."""


def notice() -> Prop:
    """Whoever wants to loot needs a permit: one sheet as large as a door, so that it can be made out from the camp, with Hell's own seal under it."""
    parts = [beam((side * 1.00, 0.07, 0), (side * 0.98, 0.06, high), 0.17, 0.16, "dark_wood", 1 + side, cuts=2, bend=0.012, ends=("sawn", "sharp")) for side, high in ((-1, 3.05), (1, 2.92))]
    parts += [beam((-0.99 + 0.02 * (row % 3), -0.01, 0.52 + row * 0.235), (0.99 - 0.03 * (row % 2), -0.01, 0.52 + row * 0.235), 0.225, 0.045, "wood", 10 + row, cuts=1, bend=0.0, rough=0.03, ends=("broken" if row == 1 else "sawn", "broken" if row == 7 else "sawn")).but(half=(1.5, 0.1, 1.0)) for row in range(10)]
    middle, top, wide, tall = SHEET
    # The post in the middle, whose top the skull hides.
    parts.append(beam((0.02, 0.06, 0.0), (0.0, 0.05, 3.06), 0.14, 0.12, "dark_wood", 4, cuts=2, ends=("sawn", "sawn")))
    parts.append(sheet_nailed_up())
    parts += [nail((middle + side * (wide / 2 - 0.09), -0.075, high), FRONT, 0.030, 24 + side) for side in (-1, 1) for high in (top - 0.09, top - tall + 0.12)]
    parts += heading()
    parts.append(moved(stamped_wax(0.016, 700, 31), (0.18, -0.100, 0.94)))
    parts += beast_skull((0.0, -0.10, 2.98), 0.62, (-14, 0, 3), 420, 40, "old_bone")
    # Whoever tore at the sheet is still pointing at what it says.
    parts += claw((-0.52, -0.09, 0.92), 0.24, (0, -24, 0), 0.6, 44, "old_bone", 0.4) + [nail((-0.50, -0.12, 0.98), FRONT, 0.022, 46)]
    parts += chain([(-1.0, -0.05, 2.70), (-1.16, -0.09, 2.30), (-1.12, -0.06, 1.86)], 0.085, 48)
    parts += [skull((0.86, -0.22, 0.12), 0.24, (-10, 8, -20), True, 200, seed=50), skull((0.62, -0.30, 0.10), 0.21, (-4, -26, 14), False, 160, seed=51)] + candles([(-0.72, -0.24, 0.0), (-0.86, -0.30, 0.0), (-0.60, -0.34, 0.0)], 52)
    return Prop(parts, 512, mud=0.35, moss=0.35, shade_reach=0.25, stains=(Stain("blood", (-0.52, -0.06, 0.80), (0.10, 0.08, 0.20)), Stain("blood", (0.0, -0.05, 2.72), (0.18, 0.08, 0.14))))


def sheet_nailed_up() -> Part:
    """The sheet, flat on its board, its edges torn here and there, its lines as large as it is itself."""
    middle, top, wide, tall = SHEET
    rng = np.random.default_rng(5)
    downs, sides = np.linspace(0, 1, 8), np.linspace(-0.5, 0.5, 6)
    own = np.array([[(tall * down, wide * side, 0.0) for side in sides] for down in downs], np.float32)
    own[[0, -1], :, 0] += rng.uniform(-0.03, 0.04, (2, len(sides)))
    own[:, [0, -1], 1] += rng.uniform(-0.03, 0.03, (len(downs), 2))
    there = np.stack([middle + own[..., 1], np.full(own.shape[:2], -0.052) - rng.uniform(0, 0.012, own.shape[:2]), top - own[..., 0]], -1)
    return sheet(there.astype(np.float32), own, "parchment", seed=20).but(half=(tall / 2, wide / 2, 1.0))


def heading() -> list[Part]:
    """What it says first, in strokes as thick as a hand, or it would be a pale spot from afar."""
    middle, top, _, _ = SHEET
    words = ((-0.52, -0.30), (-0.22, 0.20), (0.28, 0.52))
    return [beam((middle + start, -0.070, top - 0.165), (middle + end, -0.070, top - 0.165), 0.125, 0.008, "black_cloth", 60 + index, FRONT, cuts=2, bend=0.004, rough=0.2) for index, (start, end) in enumerate(words)]
