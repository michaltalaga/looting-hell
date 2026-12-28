"""The burning tombs of the heretics (Inferno, canto 10), and what is lit on graves."""
import numpy as np

import remains
from forms import ball, limb
from graves import winged_skull
from part import Part, Prop, Stain, all_moved, lathe, turned
from sculpted import sculpted
from timber import beam

from infernal.bits import CLAY, coal_bed, ring, rubble, screaming


def unlit(parts: list[Part]) -> list[Part]:
    """Candles without their flames, where the game draws the fire itself."""
    return [part for part in parts if part.paint != "flame"]


def candles() -> Prop:
    """A crowd of fat candles run together over somebody's skull, on the lid of a grave."""
    parts = [lathe([(0.0, 0.115), (0.55, 0.12), (0.61, 0.09), (0.62, 0.0)], "cave_stone", 8, seed=10, rough=0.06, smooth_skin=False), remains.skull((0.02, -0.14, 0.30), 0.44, (-6, 0, -4), True, 420, seed=11)]
    stems = ((-0.36, 0.05, 0.44, 0.078), (-0.20, 0.28, 0.63, 0.085), (0.38, 0.12, 0.49, 0.078), (0.34, -0.26, 0.21, 0.070), (-0.38, -0.26, 0.17, 0.070), (0.02, 0.10, 0.60, 0.062), (0.24, -0.42, 0.10, 0.055), (-0.16, -0.44, 0.07, 0.060), (-0.46, 0.26, 0.26, 0.060), (0.30, 0.36, 0.34, 0.060))
    for index, (x, y, tall, thick) in enumerate(stems):
        parts += remains.candle((x, y, 0.11), tall, thick * 0.85, 20 + index * 3)
    parts += unlit(remains.candle((0.10, 0.34, 0.11), 0.84, 0.075, 60))
    # Wax that ran together, over the skull's brow and off the slab.
    wax = [ball((0.0, 0.18, 0.12), (0.46, 0.30, 0.10), CLAY, "wax"), ball((0.02, -0.04, 0.50), (0.17, 0.15, 0.055), CLAY, "wax", melt=0.04), *[limb([(x, y, 0.50), (x * 1.25, y - 0.07, 0.42), (x * 1.3, y - 0.09, 0.42 - long)], [0.034, 0.026, 0.014], CLAY, "wax", melt=0.03) for x, y, long in ((-0.10, -0.16, 0.16), (0.03, -0.20, 0.08), (0.12, -0.15, 0.20))]]
    wax += [limb([(0.56 * np.cos(turn), 0.56 * np.sin(turn), 0.12), (0.625 * np.cos(turn), 0.625 * np.sin(turn), 0.08), (0.625 * np.cos(turn), 0.625 * np.sin(turn), 0.01)], [0.045, 0.030, 0.034], CLAY, "wax", melt=0.04) for turn in (-2.5, -2.2, -0.6, 0.4, 2.7)]
    parts += [sculpted(wax, 0.032, 560, seed=64)]
    return Prop(parts, 512, mud=0.15, moss=0.0, shade_reach=0.3)


def open_tomb() -> Prop:
    """A heretic's tomb, burning inside, its lid pushed off; whoever lies in it would like to get out."""
    parts = [beam((-1.15, 0, 0.08), (1.15, 0, 0.08), 1.20, 0.17, "cave_stone", 10, (0, 0, 1), 0, 0.04, 2)]
    parts += [beam((-1.04, side * 0.43, 0.54), (1.04, side * 0.43, 0.54), 0.78, 0.17, "marble", 12 + side, (0, side, 0), 0, 0.02, 1) for side in (-1, 1)] + [beam((side * 0.97, -0.50, 0.54), (side * 0.97, 0.50, 0.54), 0.78, 0.17, "marble", 16 + side, (side, 0, 0), 0, 0.02, 0) for side in (-1, 1)]
    parts += [beam((-1.13, side * 0.44, 0.95), (1.13, side * 0.44, 0.95), 0.25, 0.11, "marble", 20 + side, (0, 0, 1), 0, 0.05, 2) for side in (-1, 1)] + [beam((side * 1.00, -0.54, 0.95), (side * 1.00, 0.54, 0.95), 0.25, 0.115, "marble", 24 + side, (0, 0, 1), 0, 0.05, 1) for side in (-1, 1)]
    parts += [coal_bed((0, 0, 0.46), 0.40, 0.34, 28, 2.2), beam((-0.86, 0, 0.38), (0.86, 0, 0.38), 0.72, 0.10, "ashes", 29, (0, 0, 1), 0, 0, 0)]
    # Its front: a winged skull between two of those who warned him.
    parts += [sculpted(winged_skull((0, 0, 0), 0.92, "marble"), 0.034, 420, (0, -0.52, 0.56), seed=30), *[screaming((side * 0.72, -0.50, 0.54), 0.50, (0, 0, side * 6), "marble", 32 + side, 260, 0.5) for side in (-1, 1)]]
    parts += [beam((-0.96, 0.99, 0.30), (1.22, 0.94, 0.30), 1.18, 0.15, "cave_stone", 36, (0, -0.92, 0.40), 0, 0.04, 2, ("broken", "sawn"))]
    parts += remains.claw((-0.42, -0.44, 1.02), 0.24, (22, 0, 176), 0.9, 40, "charred", 1.4) + remains.claw((-0.12, -0.44, 1.02), 0.24, (22, 0, 184), 0.9, 41, "charred", 1.4) + [remains.skull((-0.27, -0.10, 1.00), 0.29, (-12, 0, 0), True, 300, "charred", 42)]
    parts += remains.chain([(0.90, -0.60, 0.98), (0.70, -0.60, 0.60), (0.92, -0.62, 0.30), (0.60, -0.64, 0.19)], 0.11, 44) + [part for index, (x, tall) in enumerate(((-0.98, 0.12), (-0.84, 0.18), (0.36, 0.10))) for part in remains.candle((x, -0.53, 0.165), tall, 0.036, 50 + index)] + rubble([(1.18, 0.62, 0.06, 0.14), (-1.02, 0.78, 0.05, 0.12)], 60, "cave_stone")
    return Prop(parts, 1024, mud=0.3, moss=0.15, shade_reach=0.4, stains=(Stain("soot", (0, -0.2, 1.02), (1.1, 0.5, 0.12)), Stain("soot", (0.1, 0.86, 0.8), (0.9, 0.2, 0.4))))


def urn() -> Prop:
    """An urn with somebody's soul in it, faces for handles; it was sealed, and with good reason."""
    parts = [beam((0, 0, 0.0), (0, 0, 0.54), 0.72, 0.72, "cave_stone", 10, bend=0, rough=0.03, cuts=0), beam((0, 0, 0.0), (0, 0, 0.10), 0.80, 0.80, "cave_stone", 11, bend=0, rough=0.05, cuts=0), beam((0, 0, 0.54), (0, 0, 0.665), 0.82, 0.82, "marble", 12, bend=0, rough=0.05, cuts=0)]
    parts += [lathe([(0.0, 0.66), (0.18, 0.66), (0.17, 0.70), (0.10, 0.76), (0.14, 0.82), (0.29, 0.98), (0.335, 1.12), (0.31, 1.27), (0.20, 1.38), (0.17, 1.42), (0.245, 1.495), (0.250, 1.515), (0.205, 1.51), (0.165, 1.455), (0.0, 1.44)], "old_bronze", 16, seed=13, rough=0.01), lathe([(0.165, 1.462), (0.09, 1.485), (0.0, 1.475)], "soul", 10, seed=14, rough=0.08)]
    parts += [part for index, side in enumerate((-1, 1)) for part in (screaming((side * 0.315, -0.01, 1.14), 0.24, (0, 0, side * 90), "old_bronze", 16 + index, 170, 0.7), ring((side * 0.415, 0, 1.06), 0.085, 0.018, (90, 0, 90), "old_bronze", 10, 18 + index))]
    # Bones in relief round its belly, and what seeps over its lip.
    parts += [remains.skull((0.300 * np.cos(turn), 0.300 * np.sin(turn), 1.08), 0.17, (0, 0, float(np.degrees(turn)) + 90), False, 150, "old_bronze", 20 + index) for index, turn in enumerate(np.radians((-90, -48, -132, 60, 120)))]
    parts += [sculpted([limb([(0.17 * np.cos(turn), 0.17 * np.sin(turn), 1.50), (0.262 * np.cos(turn), 0.262 * np.sin(turn), 1.50), (0.250 * np.cos(turn), 0.250 * np.sin(turn), 1.42 - long)], [0.030, 0.026, 0.010], CLAY, "soul")], 0.018, 60, seed=30 + index) for index, (turn, long) in enumerate(((-1.2, 0.05), (-2.3, 0.0)))]
    parts += remains.chain([(0.34, -0.05, 1.22), (0.20, -0.32, 1.26), (0.0, -0.36, 1.22), (-0.20, -0.32, 1.27), (-0.34, -0.05, 1.23)], 0.058, 36) + remains.parchment((0.0, -0.385, 1.24), (0, -1, 0), 0.13, 0.20, 40) + [sculpted(winged_skull((0, 0, 0), 0.52, "cave_stone"), 0.028, 200, (0, -0.365, 0.33), seed=42)]
    parts += [part for index, (x, y, tall) in enumerate(((-0.32, -0.30, 0.10), (0.31, -0.32, 0.07))) for part in remains.candle((x, y, 0.665), tall, 0.028, 44 + index)] + all_moved([remains.skull((0, 0, 0), 0.19, (0, 0, 0), False, 170, "old_bone", 48)], (0.32, -0.42, 0.10), turned((-16, 10, -20)))
    return Prop(parts, 512, mud=0.2, moss=0.25, shade_reach=0.3, stains=(Stain("soot", (0, 0, 1.5), (0.26, 0.26, 0.05)),))


SHAPES = {
    "grim_candles": candles,
    "grim_open_tomb": open_tomb,
    "grim_urn": urn,
}
