"""The burning waste: basalt, black glass, lava and sulphur."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, lathe, pole, turned
from sculpted import sculpted

from infernal.bits import CLAY, arm, bones, boulder, crystal, drift, rubble, screaming


def basalt_columns() -> Prop:
    """Six-sided columns packed together, as cooled lava stands, somebody caught between them as it set."""
    rng = np.random.default_rng(5)
    parts = []
    for row in range(4):
        for place in range(4 - row % 2):
            x, y = (place - (3 - row % 2) / 2) * 0.56, (row - 1.5) * 0.49
            tall = max(0.35, 0.5 + row * 0.55 - abs(x) * 0.35 + rng.uniform(-0.25, 0.35))
            radius = 0.305 * rng.uniform(0.96, 1.02)
            column = lathe([(radius * 1.02, -0.05), (radius, tall * 0.35), (radius * 0.99, tall * 0.62), (radius * 0.95, tall), (0.0, tall + 0.015)], "basalt", 6, (x, y, 0), turned((rng.uniform(-1.5, 1.5), rng.uniform(-1.5, 1.5), 30)), row * 7 + place, 0.03, False, rounded=0.02)
            points = column.points.copy()
            top = points[:, 2] > tall * 0.9
            points[top, 2] += (points[top, 0] - x) * rng.uniform(-0.30, 0.30) + (points[top, 1] - y) * rng.uniform(-0.30, 0.30)
            parts.append(column.but(points=points))
    parts += [screaming((0.0, -0.44, 0.74), 0.50, (-10, 0, 4), "basalt", 40, 340), arm((-0.36, -0.42, 0.62), (-12, -14, -10), 0.62, 41, "basalt"), arm((0.40, -0.12, 1.18), (14, 22, 20), 0.55, 42, "basalt")]
    parts += rubble([(-0.92, -0.78, 0.08, 0.17), (0.86, -0.72, 0.07, 0.15), (-0.30, -0.98, 0.05, 0.11), (1.00, 0.30, 0.09, 0.16), (-1.02, 0.42, 0.08, 0.15)], 50, "basalt") + [remains.skull((0.28, -0.96, 0.12), 0.24, (-20, 10, 18), False, 220, "old_bone", 56)]
    return Prop(parts, 1024, mud=0.25, moss=0, shade_reach=0.4, stains=(Stain("soot", (0, 0.2, 0), (1.4, 1.2, 0.3)),))


def obsidian_shards() -> Prop:
    """Black glass driven up out of the ground, keen enough that somebody bled on it."""
    shards = [((0, 0.10, -0.05), 0.30, 2.42, (-6, 5, 0)), ((-0.42, -0.05, -0.05), 0.24, 1.70, (4, -20, 0)), ((0.42, 0.0, -0.05), 0.22, 1.42, (8, 24, 0)), ((0.08, -0.40, -0.05), 0.18, 1.02, (24, 4, 0)), ((-0.2, 0.45, -0.05), 0.20, 1.22, (-22, -8, 0)), ((0.26, 0.38, -0.05), 0.15, 0.95, (-26, 16, 0)), ((-0.36, -0.42, -0.05), 0.11, 0.62, (30, -18, 0)), ((0.55, -0.36, -0.05), 0.12, 0.60, (26, 34, 0)), ((-0.72, 0.18, -0.05), 0.12, 0.66, (-6, -34, 0))]
    parts = [crystal(at, radius, tall, "obsidian", lean, 5, 0.42, 10 + index) for index, (at, radius, tall, lean) in enumerate(shards)]
    parts += rubble([(0.0, -0.66, 0.05, 0.12), (0.72, 0.30, 0.06, 0.14), (-0.70, -0.34, 0.05, 0.12), (-0.52, 0.62, 0.05, 0.12), (0.34, 0.64, 0.05, 0.10)], 30, "obsidian", 30) + [drift([(0, 0, 0.80, 0.68, 0.14)], "ashes", 36, 90)]
    parts += remains.claw((0.10, -0.66, 0.12), 0.22, (-66, 0, 12), 1.1, 40) + [remains.skull((-0.30, -0.66, 0.15), 0.24, (-14, 8, -14), True, 230, seed=41)]
    return Prop(parts, 512, mud=0.1, moss=0, shade_reach=0.3, stains=(Stain("blood", (-0.42, -0.35, 0.55), (0.14, 0.18, 0.34)), Stain("blood", (0.0, -0.70, 0.10), (0.5, 0.25, 0.06))))


def lava_pool() -> Prop:
    """A pool of molten rock in a rim of cooled crust; somebody didn't quite get out."""
    rng = np.random.default_rng(9)
    parts = [lathe([(1.14, 0.075), (0.6, 0.085), (0.0, 0.08)], "lava", 20, seed=1, rough=0.04)]
    for step in range(17):
        turn = 2 * np.pi * step / 17
        reach = 1.13 + rng.uniform(-0.06, 0.05)
        parts.append(boulder((reach * np.cos(turn), reach * np.sin(turn), 0.09), (rng.uniform(0.20, 0.29), rng.uniform(0.15, 0.22), rng.uniform(0.15, 0.27)), "lava_rock" if step % 4 == 0 else "basalt", 10 + step, 62, 3))
    parts += [boulder((0.36, 0.40, 0.07), (0.24, 0.18, 0.09), "basalt", 40, 60, 3), boulder((-0.52, -0.16, 0.07), (0.18, 0.15, 0.07), "basalt", 41, 50, 3)]
    parts += remains.claw((0.10, -0.98, 0.32), 0.24, (-66, 0, 8), 1.2, 44, "charred", 1.1) + remains.claw((-0.24, -1.02, 0.30), 0.23, (-60, 0, -12), 1.2, 45, "charred", 1.1) + [remains.skull((-0.07, -0.66, 0.18), 0.26, (-24, 0, 4), True, 240, "old_bone", 46)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.25, stains=(Stain("soot", (0, 0, 0.3), (1.6, 1.6, 0.14)),))


CONE = [(1.02, 0.0), (0.84, 0.24), (0.62, 0.66), (0.46, 1.02), (0.36, 1.27), (0.30, 1.31), (0.235, 1.24), (0.20, 1.10), (0.0, 1.10)]


def lava_vent() -> Prop:
    """A cone of slag with lava in its mouth and running down its sides; its mouth is one."""
    parts = [lathe(CONE, "lava_rock", 15, seed=3, rough=0.08), lathe([(0.27, 1.17), (0.0, 1.20)], "lava", 10, seed=4)]
    rng = np.random.default_rng(6)
    for index, (turn, reach) in enumerate(((-84, 1.0), (-52, 0.72), (38, 0.92), (150, 0.80))):
        points = []
        for share in np.linspace(0, reach, 6):
            radius, high = np.interp(share, np.linspace(0, 1, 6), (0.27, 0.40, 0.52, 0.68, 0.90, 1.05)), np.interp(share, np.linspace(0, 1, 6), (1.29, 1.20, 0.92, 0.58, 0.20, 0.02))
            a = np.radians(turn + rng.uniform(-6, 6) + 14 * share)
            points.append((radius * np.cos(a), radius * np.sin(a), high))
        parts.append(pole(points, [0.075, 0.070, 0.060, 0.068, 0.085, 0.11 if reach > 0.9 else 0.03], "lava", 6, 2, 10 + index, 0.12))
    parts += [boulder(at, radii, paint, 20 + index, 90) for index, (at, radii, paint) in enumerate((((0.78, 0.52, 0.10), (0.30, 0.26, 0.24), "basalt"), ((-0.80, 0.34, 0.10), (0.27, 0.24, 0.22), "basalt"), ((-0.62, -0.62, 0.08), (0.24, 0.22, 0.19), "lava_rock"), ((0.72, -0.40, 0.08), (0.24, 0.20, 0.17), "basalt"), ((0.10, 0.78, 0.08), (0.26, 0.22, 0.20), "basalt")))]
    parts += [screaming((0.05, -0.50, 0.74), 0.50, (-24, 0, 8), "basalt", 30, 340), *remains.claw((-0.36, -0.40, 0.90), 0.22, (-20, -20, -20), 1.2, 31, "charred", 0.8)]
    return Prop(parts, 1024, mud=0.05, moss=0, shade_reach=0.35, stains=(Stain("soot", (0, 0, 1.3), (0.5, 0.5, 0.30)),))


def lava_rock() -> Prop:
    """A boulder split by the heat inside it, and by who was inside it."""
    parts = [boulder((-0.50, 0.02, 0.36), (0.44, 0.56, 0.60), "basalt", 3, 240, 5), boulder((0.52, 0.05, 0.30), (0.42, 0.55, 0.50), "basalt", 8, 220, 5), boulder((0.02, 0.06, 0.28), (0.34, 0.50, 0.58), "lava", 2, 130, 3)]
    parts += [boulder((0.72, -0.34, 0.08), (0.17, 0.14, 0.13), "lava_rock", 9, 60, 3), boulder((-0.66, -0.38, 0.08), (0.18, 0.13, 0.13), "basalt", 10, 60, 3)]
    parts += [arm((0.02, -0.36, 0.40), (6, 6, 6), 0.56, 12, "charred", 200, 0.8), remains.skull((0.06, -0.44, 0.32), 0.27, (-10, 6, 6), True, 260, "charred", 13)]
    return Prop(parts, 512, mud=0.05, moss=0, shade_reach=0.3, stains=(Stain("soot", (0.0, -0.1, 0.8), (0.4, 0.5, 0.3)),))


def sulphur_crystals() -> Prop:
    parts = [drift([(-0.05, -0.02, 0.66, 0.58, 0.20), (0.30, 0.20, 0.34, 0.32, 0.17), (-0.40, -0.26, 0.32, 0.28, 0.15)], "sulphur", 12, 200, 0.06)]
    rng = np.random.default_rng(3)
    for step in range(9):
        turn = 2 * np.pi * step / 9 + rng.uniform(-0.2, 0.2)
        reach = 0.12 if step % 3 == 0 else 0.40
        lean = 10 + reach * 60
        parts.append(crystal((reach * np.cos(turn) - 0.05, reach * np.sin(turn) - 0.03, 0.05), rng.uniform(0.095, 0.15), rng.uniform(0.5, 1.0) + (0.4 - reach), "sulphur", (lean * -np.sin(turn), lean * np.cos(turn), 0), 5, 0.62, 20 + step))
    parts += [crystal((0.55 * np.cos(turn) - 0.05, 0.52 * np.sin(turn), 0.04), 0.055, 0.26, "sulphur", (30 * -np.sin(turn), 30 * np.cos(turn), 0), 5, 0.6, 40 + index) for index, turn in enumerate((0.3, 1.3, 2.4, 3.3, 4.2, 5.4))]
    parts += [remains.skull((0.18, -0.52, 0.20), 0.24, (-18, 12, 18), True, 240, "sulphur", 50), *remains.claw((-0.42, -0.50, 0.14), 0.21, (-58, 0, -16), 1.2, 51, "old_bone", 0.8)]
    return Prop(parts, 512, mud=0.1, moss=0, shade_reach=0.3, stains=(Stain("soot", (0, 0, 0), (0.9, 0.9, 0.08)),))


def bone_field() -> Prop:
    """What's left of a giant and of some smaller fools, half buried in ash."""
    parts = [drift([(0, 0, 0.72, 0.46, 0.07)], "ashes", 1, 70), remains.skull((-0.38, -0.20, 0.17), 0.44, (-18, 8, -20), True, 420, seed=2)]
    for step in range(5):
        x, tall = 0.10 + step * 0.145, 0.60 - abs(step - 1.6) * 0.105
        parts += [pole([(x, 0.40, -0.03), (x + 0.03, 0.42, tall * 0.6), (x + 0.02, 0.26, tall), (x - 0.01, 0.02, tall * 0.88), (x - 0.03, -0.10, tall * 0.60)], [0.036, 0.034, 0.030, 0.024, 0.008], "bone", 5, 2, 10 + step, 0.08)]
    parts += [sculpted([ball((0.10 + step * 0.145, 0.42, 0.10), (0.075, 0.065, 0.07), CLAY, "old_bone") for step in range(5)], 0.030, 130, seed=20)]
    parts += bones([((-0.72, 0.30, 0.06), (-0.14, 0.44, 0.06)), ((0.12, -0.42, 0.05), (0.64, -0.28, 0.07)), ((-0.10, 0.06, 0.05), (0.02, 0.34, 0.06))], 0.040, 30) + [remains.skull((0.44, -0.04, 0.12), 0.22, (-26, -14, 30), False, 200, "old_bone", 34), *remains.claw((-0.04, -0.34, 0.07), 0.20, (-20, 14, 10), 0.8, 35)]
    parts += [pole([(-0.62, -0.02, 0.0), (-0.70, 0.02, 0.42), (-0.69, 0.02, 0.50)], [0.016, 0.014, 0.004], "iron", 4, seed=38), limb_of_iron((-0.66, 0.0, 0.26))]
    return Prop(parts, 512, mud=0.2, moss=0.1, shade_reach=0.3)


def limb_of_iron(at: tuple[float, float, float]) -> Part:
    """The guard of a sword stuck in the ground."""
    return sculpted([limb([(-0.09, 0, 0.0), (0, 0, 0.012), (0.09, 0, 0.0)], [0.016, 0.014, 0.018], CLAY, "iron")], 0.016, 40, at, turned((0, 0, 30)), seed=39)


def smoke_stack() -> Prop:
    """Slag chimneys grown out of one foot, crooked, screaming, their throats red hot."""
    parts = [boulder((0, 0, 0.10), (0.94, 0.80, 0.42), "basalt", 20, 260, 6)]
    for index, ((x, y), tall, radius, (lean_x, lean_y)) in enumerate((((-0.30, 0.10), 2.30, 0.40, (0.10, 0.05)), ((0.42, 0.18), 1.62, 0.33, (0.24, 0.10)), ((0.10, -0.42), 1.05, 0.27, (-0.05, -0.18)))):
        shares, wide = (0.0, 0.22, 0.45, 0.62, 0.80, 0.93, 1.0), (1.05, 0.82, 0.86, 0.70, 0.76, 0.64, 0.72)
        line = [(x + lean_x * share * share, y + lean_y * share * share, tall * share) for share in shares]
        parts.append(pole(line, [radius * each for each in wide], "lava_rock", 9, 1, 30 + index, 0.13, ends=(False, False)))
        top = line[-1]
        parts += [lathe([(radius * 0.74, -0.05), (radius * 0.62, 0.05), (radius * 0.44, 0.03), (radius * 0.40, -0.12), (0, -0.12)], "basalt", 9, top, seed=40 + index, rough=0.10), lathe([(radius * 0.46, -0.05), (0, -0.03)], "lava", 8, top, seed=44 + index)]
    parts += [screaming((-0.24, -0.20, 1.52), 0.46, (4, 0, -8), "basalt", 50, 320), screaming((0.52, -0.06, 0.92), 0.38, (-4, 0, 14), "basalt", 51, 260)] + rubble([(0.70, -0.52, 0.09, 0.17), (-0.72, -0.44, 0.09, 0.18), (-0.20, -0.72, 0.06, 0.13)], 54, "basalt")
    return Prop(parts, 1024, mud=0.05, moss=0, shade_reach=0.4, stains=(Stain("soot", (-0.20, 0.15, 2.3), (0.5, 0.5, 0.4)), Stain("soot", (0.66, 0.28, 1.6), (0.4, 0.4, 0.3)), Stain("soot", (0.05, -0.6, 1.05), (0.35, 0.35, 0.25))))


SHAPES = {
    "grim_basalt_columns": basalt_columns,
    "grim_bone_field": bone_field,
    "grim_lava_pool": lava_pool,
    "grim_lava_rock": lava_rock,
    "grim_lava_vent": lava_vent,
    "grim_obsidian_shards": obsidian_shards,
    "grim_smoke_stack": smoke_stack,
    "grim_sulphur_crystals": sulphur_crystals,
}
