"""Hell's forge, where its weapons and chains are made: everything stands by something red hot."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, lathe, moved, panel, pole, turned
from sculpted import sculpted
from things import bellows, halberd
from timber import band, beam, boards
from walls import FRONT
from woods import face_of

from infernal.bits import CLAY, bones, coal_bed, put, ring, rubble, screaming, spikes, sword
from infernal.siege import shield


def hammer(foot: tuple[float, float, float], top: tuple[float, float, float], seed: int, size: float = 1.0) -> list[Part]:
    """A smith's great hammer, its head across the end of its handle."""
    way = np.array(top) - np.array(foot)
    aside = np.cross(way, (0.35, 1.0, 0.0))
    aside /= np.linalg.norm(aside)
    end = np.array(top)
    return [pole([foot, top], [0.026 * size, 0.022 * size], "wood", 6, seed=seed, rough=0.08), beam(tuple(end - aside * 0.21 * size), tuple(end + aside * 0.21 * size), 0.21 * size, 0.21 * size, "iron", seed + 1, FRONT, 0, 0.05, 1), remains.lashing(tuple(end - way / np.linalg.norm(way) * 0.15 * size), tuple(way), 0.030 * size, 0.09 * size, seed + 2, 6)]


def forge_furnace() -> Prop:
    """The forge's furnace, a head of brick with a chimney for a crown, its mouth full of fire."""
    parts = [beam((0, 0.10, -0.05), (0, 0.10, 2.24), 2.44, 1.90, "dis_brick", 10, bend=0, rough=0.03, cuts=0, narrow=0.76), beam((0, 0.20, 2.18), (0, 0.20, 3.92), 1.12, 1.02, "dis_brick", 11, bend=0, rough=0.03, cuts=0, narrow=0.70), beam((0, 0.06, -0.05), (0, 0.06, 0.22), 2.62, 1.94, "cave_stone", 12, bend=0, rough=0.05, cuts=0), beam((0, 0.20, 2.16), (0, 0.20, 2.34), 1.46, 1.34, "cave_stone", 13, bend=0, rough=0.06, cuts=0)]
    parts += [beam((x0, y0, 3.94), (x1, y1, 3.94), 0.20, 0.20, "cave_stone", 14 + index, (0, 0, 1), 0, 0.07, 1) for index, (x0, y0, x1, y1) in enumerate(((-0.50, -0.20, 0.50, -0.20), (-0.50, 0.60, 0.50, 0.60), (-0.41, -0.14, -0.41, 0.54), (0.41, -0.14, 0.41, 0.54)))] + [beam((0, 0.20, 3.80), (0, 0.20, 3.93), 0.70, 0.62, "coals", 18, bend=0, rough=0, cuts=0)]
    # The face: brow, cheeks and jaws of black stone round the fire.
    stone = "basalt"
    face = [limb([(-0.86, -0.86, 1.90), (-0.46, -1.02, 1.98), (0, -1.02, 1.74), (0.46, -1.02, 1.98), (0.86, -0.86, 1.90)], [0.13, 0.16, 0.15, 0.16, 0.13], CLAY, stone), limb([(0, -1.00, 1.78), (0, -1.14, 1.46)], [0.10, 0.17], CLAY, stone, melt=0.05)]
    face += [limb([(side * 0.86, -0.84, 1.86), (side * 0.94, -0.94, 1.35), (side * 0.88, -1.00, 0.80), (side * 0.66, -1.06, 0.38)], [0.13, 0.17, 0.16, 0.16], CLAY, stone, melt=0.06) for side in (-1, 1)] + [limb([(-0.78, -0.98, 1.36), (-0.36, -1.10, 1.32), (0, -1.12, 1.35), (0.36, -1.10, 1.32), (0.78, -0.98, 1.36)], [0.12, 0.13, 0.12, 0.13, 0.12], CLAY, stone, melt=0.05), limb([(-0.76, -1.04, 0.42), (0, -1.16, 0.30), (0.76, -1.04, 0.42)], [0.17, 0.19, 0.17], CLAY, stone, melt=0.06)]
    parts += [sculpted(face, 0.070, 1300, seed=20), beam((-0.80, -0.88, 0.84), (0.80, -0.88, 0.84), 0.96, 0.10, "lava", 21, FRONT, 0, 0, 0)] + [coal_bed((side * 0.36, -0.98, 0.42), 0.32, 0.24, 22 + side, 1.2) for side in (-1, 1)]
    parts += spikes([((x, -1.10, 1.28), (x * 0.98, -1.16, 1.28 - long)) for x, long in ((-0.58, 0.30), (-0.36, 0.42), (-0.13, 0.30), (0.14, 0.38), (0.37, 0.28), (0.58, 0.36))] + [((x, -1.12, 0.48), (x, -1.17, 0.48 + long)) for x, long in ((-0.48, 0.26), (-0.24, 0.20), (0.02, 0.27), (0.27, 0.18), (0.50, 0.26))], 0.080, 24, "old_bone", 6)
    parts += [sculpted([ball((0, 0, 0), (0.20, 0.10, 0.105), CLAY, "ember")], 0.05, 90, (side * 0.46, -0.89, 1.72), turned((0, side * -14, 0)), seed=40 + side) for side in (-1, 1)]
    for side in (-1, 1):
        parts += [pole([(side * 0.76, -0.40, 2.04), (side * 1.08, -0.52, 2.18), (side * 1.27, -0.55, 2.46), (side * 1.26, -0.50, 2.80), (side * 1.14, -0.48, 3.05)], [0.175, 0.150, 0.110, 0.060, 0.010], "horn", 8, 2, 44 + side, 0.10)]
    # Iron straps, the bellows with its lever, and what is fed to it.
    parts += [beam((-0.92, -0.64, 2.12), (0.92, -0.64, 2.12), 0.09, 0.03, "iron", 48, cuts=0)]
    pump = bellows((0, 0, 0), 0, 50)
    parts += all_moved([part.but(points=(part.points * (1.18, 1.05, 1.18)).astype(np.float32)) for part in pump], (1.80, -0.20, 0.34), turned((0, 0, -90))) + [beam((1.80, 0.14, 0.0), (1.80, 0.14, 1.60), 0.12, 0.12, "dark_wood", 62, cuts=1), beam((1.80, -0.56, 0.0), (1.80, -0.56, 0.34), 0.14, 0.14, "dark_wood", 63, cuts=0), beam((1.38, 0.02, 1.40), (2.36, 0.02, 1.62), 0.08, 0.08, "wood", 64, cuts=1), remains.rope([(2.05, 0.0, 1.54), (2.04, -0.12, 1.15), (2.03, -0.18, 0.82)], 0.018, 2, 65)]
    parts += remains.chain([(-0.98, -0.72, 2.0), (-1.06, -0.90, 1.55), (-1.02, -0.98, 1.10)], 0.11, 70) + [remains.skull((-0.52, -0.62, 2.40), 0.30, (-4, 0, -14), True, 240, "charred", 74), remains.skull((0.60, -0.56, 2.42), 0.28, (-4, 0, 18), True, 220, seed=75), *remains.claw((-0.30, -1.22, 0.52), 0.24, (-60, 0, -10), 0.9, 76, "charred", 1.0), *bones([((0.56, -1.22, 0.06), (0.92, -1.12, 0.06)), ((0.66, -1.10, 0.10), (0.84, -1.26, 0.09))], 0.028, 77), remains.skull((-0.92, -1.12, 0.14), 0.27, (-16, 0, -20), True, 220, "charred", 79)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.6, stains=(Stain("soot", (0, -0.85, 2.2), (0.9, 0.3, 0.45)), Stain("soot", (0, 0.2, 3.7), (0.7, 0.7, 0.5))))


def anvil() -> Prop:
    """A great anvil on a stump, a red-hot blade on it, a hammer leaning at its foot, what it was tried on beside it."""
    parts = [lathe([(0.60, 0.0), (0.52, 0.10), (0.48, 0.46), (0.45, 0.50), (0.0, 0.50)], "bark", 13, seed=10, rough=0.09), band(0.525, (0, 0, 0.34), 0.09, 0.014, sides=13, seed=11)]
    block = [slab((0, 0, 0.545), (0.36, 0.22, 0.060), CLAY, "iron", rounding=0.03), slab((0, 0, 0.70), (0.17, 0.12, 0.17), CLAY, "iron", rounding=0.04, melt=0.09), slab((0.08, 0, 0.965), (0.46, 0.170, 0.115), CLAY, "iron", rounding=0.02, melt=0.06), limb([(-0.32, 0, 0.98), (-0.66, 0, 1.03), (-0.96, 0, 1.075)], [0.130, 0.080, 0.012], CLAY, "iron", melt=0.04)]
    parts += [sculpted(block, 0.036, 620, seed=12), screaming((0.10, -0.13, 0.90), 0.27, (4, 0, 0), "iron", 13, 220, 0.5)]
    # A sword half made, still glowing but for its tang.
    parts += [moved(panel([(-0.62, 0.0), (-0.52, -0.055), (0.36, -0.065), (0.36, 0.065), (-0.52, 0.055)], 0.030, "ember", (0, 0, 0), np.eye(3, dtype=np.float32), 14), (0.10, -0.02, 1.105), turned((0, 0, 12))), pole([(0.44, 0.075, 1.105), (0.88, 0.165, 1.112)], [0.018, 0.012], "iron", 5, seed=15)]
    parts += hammer((0.76, -0.62, 0.02), (0.52, -0.34, 0.92), 18, 0.95) + [*bones([((-0.62, -0.50, 0.03), (-0.34, -0.58, 0.03))], 0.024, 22), remains.skull((-0.52, -0.42, 0.13), 0.25, (-14, 0, -24), True, 220, seed=24)]
    # Tongs hang on the stump's hoop.
    parts += [pole([(-0.18 + side * 0.02, -0.56, 0.44), (-0.18 - side * 0.05, -0.60, 0.20), (-0.18 + side * 0.03, -0.60, 0.05)], [0.013, 0.014, 0.012], "iron", 4, seed=28 + side) for side in (-1, 1)]
    return Prop(parts, 1024, mud=0.25, moss=0.0, shade_reach=0.3, stains=(Stain("soot", (0, 0, 1.0), (0.6, 0.2, 0.06)), Stain("blood", (0.1, -0.2, 0.55), (0.3, 0.3, 0.12))))


def grindstone() -> Prop:
    """A grindstone in its trestle, a sword laid on it and on the post beside it; it is wetted with blood."""
    stone = lathe([(0.06, -0.13), (0.60, -0.13), (0.615, -0.10), (0.590, 0.0), (0.615, 0.10), (0.60, 0.13), (0.06, 0.13)], "rock", 20, (0, 0, 0.95), turned((90, 0, 0)), 10, 0.035)
    parts = [stone]
    for side in (-1, 1):
        parts += [beam((way * 0.64, side * 0.30, 0.0), (way * 0.05, side * 0.23, 1.04), 0.11, 0.09, "dark_wood", 12 + side + 3 * way, (0, side, 0), cuts=1) for way in (-1, 1)] + [beam((-0.52, side * 0.31, 0.30), (0.52, side * 0.31, 0.30), 0.10, 0.06, "wood", 20 + side, (0, side, 0), cuts=1), remains.lashing((0, side * 0.23, 0.98), (1, 0, 0), 0.085, 0.10, 23 + side, 6)]
    parts += [pole([(0, -0.46, 0.95), (0, 0.36, 0.95)], [0.035, 0.035], "iron", 7, seed=26), pole([(0, -0.45, 0.95), (0.25, -0.46, 0.72)], [0.030, 0.028], "iron", 5, seed=27), remains.bone((0.25, -0.42, 0.72), (0.25, -0.72, 0.72), 0.030, 28)]
    parts += sword((-0.34, -0.02, 1.655), (1.12, -0.02, 1.345), 30, (0, 0, 1), wide=0.075) + [beam((0.90, -0.02, 0.0), (0.76, -0.02, 1.40), 0.085, 0.07, "wood", 34, (0, -1, 0), cuts=1)]
    # The trough under it, and the head that steadies the axle.
    parts += [beam((-0.42, side * 0.17, 0.22), (0.42, side * 0.17, 0.22), 0.16, 0.04, "wood", 36 + side, (0, side, 0), cuts=0) for side in (-1, 1)] + [beam((-0.42, 0, 0.15), (0.42, 0, 0.15), 0.34, 0.04, "wood", 39, (0, 0, 1), cuts=0), beam((-0.38, 0, 0.22), (0.38, 0, 0.22), 0.28, 0.05, "gore", 40, (0, 0, 1), 0, 0.0, 0)]
    parts += [screaming((0, -0.30, 1.02), 0.30, (0, 0, 0), "dark_wood", 41, 200, 0.6), remains.skull((-0.52, -0.46, 0.13), 0.25, (-14, 0, -24), True, 220, seed=42), *remains.claw((0.52, -0.42, 0.05), 0.20, (-80, 0, 40), 0.8, 43)]
    return Prop(parts, 1024, mud=0.3, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (0, 0, 1.55), (0.35, 0.2, 0.16)), Stain("blood", (0.2, -0.05, 0.5), (0.4, 0.3, 0.2))))


def quench_trough() -> Prop:
    """A trough for cooling blades; they are hardened in what a man is full of."""
    parts = boards((-1.0, -0.40, 0.14), (2.0, 0, 0), (0, 0, 0.62), 3, 0.075, "dark_wood", 10, 0.02, 0.03) + boards((-1.0, 0.40, 0.14), (2.0, 0, 0), (0, 0, 0.62), 3, 0.075, "dark_wood", 14, 0.02, 0.03) + [part for side in (-1, 1) for part in boards((side * 0.96, -0.40, 0.14), (0, 0.80, 0), (0, 0, 0.64), 3, 0.075, "wood", 18 + side * 4, 0.02, 0.03)] + [beam((-0.96, 0, 0.18), (0.96, 0, 0.18), 0.78, 0.06, "dark_wood", 26, (0, 0, 1), cuts=0)]
    parts += [beam((x, side * 0.45, 0.10), (x, side * 0.45, 0.82), 0.10, 0.03, "iron", 28 + index, (0, side, 0), cuts=0) for index, (x, side) in enumerate((x, side) for x in (-0.55, 0.55) for side in (-1, 1))] + [beam((x, -0.46, 0.07), (x, 0.46, 0.07), 0.22, 0.14, "dark_wood", 34 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-0.72, 0.72))]
    for index, (x, lean) in enumerate(((-0.35, 16), (0.10, -10), (0.55, 20))):
        way = np.array((np.sin(np.radians(lean)), 0.0, np.cos(np.radians(lean))))
        foot = np.array((x - way[0] * 0.42, 0.04 - 0.06 * index, 0.50))
        made = sword(tuple(foot), tuple(foot + way * 1.06), 40 + index * 5, FRONT, "ember", 0.085)
        parts += made + [beam(tuple(foot + way * 0.68), tuple(foot + way * 0.83), 0.088, 0.016, "iron", 60 + index, FRONT, 0, 0, 0)]
    parts += [screaming((0.0, -0.44, 0.47), 0.36, (0, 0, 0), "iron", 64, 220, 0.5), *remains.claw((-0.72, -0.45, 0.80), 0.20, (30, 0, 176), 0.6, 66, "bone", 1.3), remains.skull((0.86, -0.30, 0.90), 0.23, (-6, 0, 14), True, 210, "charred", 67)]
    return Prop(parts, 1024, mud=0.35, moss=0.1, shade_reach=0.3, stains=(Stain("blood", (-0.7, -0.44, 0.60), (0.22, 0.12, 0.25)), Stain("soot", (0.1, 0, 1.0), (0.6, 0.2, 0.2))))


def weapon_heap() -> Prop:
    """What the beaten carried, thrown on a heap with some of the beaten still holding on to it."""
    scrap = [ball((0, 0, 0.05), (1.00, 0.80, 0.42), CLAY, "iron"), ball((0.66, -0.36, 0.05), (0.50, 0.44, 0.32), CLAY, "iron", melt=0.10), ball((-0.62, 0.26, 0.05), (0.52, 0.48, 0.32), CLAY, "iron", melt=0.10)]
    parts = [sculpted(scrap, 0.095, 320, seed=10)]
    rng = np.random.default_rng(12)
    # Plates, rims and splinters all over it, so that no one shape shows.
    for index in range(16):
        turn, out = rng.uniform(0, 6.28), rng.uniform(0.25, 0.92)
        x, y = 1.02 * out * np.cos(turn), 0.80 * out * np.sin(turn)
        z = 0.05 + 0.42 * np.sqrt(max(0.0, 1 - out * out)) + 0.03
        size = rng.uniform(0.10, 0.20)
        parts.append(panel([(-size, -size * 0.7), (size * 0.8, -size), (size, size * 0.6), (-size * 0.5, size)], 0.016, ("iron", "old_bronze", "iron", "dark_wood")[index % 4], (x, y, z), turned((rng.uniform(-28, 28), rng.uniform(-28, 28), rng.uniform(0, 360))), 14 + index))
    for index, (x, y, lean, tall) in enumerate(((-0.50, 0.10, 18, 1.50), (0.10, 0.30, -8, 1.75), (0.55, 0.05, -24, 1.40), (-0.15, -0.35, 6, 1.35), (0.32, -0.42, 34, 1.05))):
        a = np.radians(lean)
        parts += sword((x, y, 0.16), (x + np.sin(a) * tall, y - 0.05, 0.16 + np.cos(a) * tall), 40 + index * 5, (0.25 * (index % 3 - 1), -1, 0), wide=0.085)
    parts += halberd((-0.78, 0.34, 0.10), (-1.18, 0.45, 2.32), 70) + [pole([(0.92, 0.38, 0.12), (1.10, 0.46, 1.42)], [0.026, 0.022], "wood", 5, seed=74), pole([(1.10, 0.46, 1.42), (1.115, 0.465, 1.52)], [0.026, 0.004], "wood", 5, seed=75), remains.rag(((-1.10, 0.42, 1.90), (-0.98, 0.40, 1.25)), 0.40, "red_cloth", 76, 6, 4, 0.03, ragged=0.7)]
    parts += all_moved(shield(), (-0.60, -0.62, 0.44), turned((-28, 0, -20))) + [remains.skull((0.28, -0.62, 0.46), 0.28, (-16, 0, 10), True, 280, seed=80), *helmet((0.70, -0.42, 0.42), (-24, 20, 30), 1.0, 82), *remains.claw((-0.02, -0.68, 0.34), 0.24, (30, 20, 0), 1.0, 86), *remains.ribs((0.20, 0.00, 0.62), 0.48, (-60, 0, 30), 5, 88), *remains.claw((0.34, -0.42, 1.0), 0.18, (10, 20, 0), 0.5, 90, "bone", 1.6)]
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.28, -0.6, 0.4), (0.3, 0.2, 0.2)), Stain("blood", (-0.3, 0.1, 1.0), (0.12, 0.12, 0.35))))


def helmet(at: tuple[float, float, float], turn: tuple[float, float, float], size: float, seed: int, eyes: str = "hollow") -> list[Part]:
    """A closed helm with a slit to look through and holes to breathe by."""
    forms = [ball((0, 0, 0.05), (0.135, 0.155, 0.165), CLAY, "iron"), limb([(0, 0, 0.02), (0, -0.01, -0.12)], [(0.128, 0.148), (0.112, 0.130)], CLAY, "iron", melt=0.03), limb([(0, -0.02, 0.215), (0, 0.10, 0.18), (0, 0.155, 0.04)], [0.020, 0.024, 0.016], CLAY, "iron", melt=0.02), limb([(0, -0.155, 0.05), (0, -0.185, -0.04), (0, -0.150, -0.15)], [0.030, 0.044, 0.030], CLAY, "iron", melt=0.03)]
    forms += [ball((side * 0.062, -0.150, 0.045), (0.056, 0.055, 0.014), CLAY, eyes, cut=True, lined=True) for side in (-1, 1)] + [ball((side * 0.060, -0.140, -0.06 - 0.035 * row), (0.010, 0.06, 0.010), CLAY, "hollow", cut=True) for side in (-1, 1) for row in range(3)]
    return [sculpted(forms, 0.015, 420, at, turned(turn), size, seed)]


def armour_stand() -> Prop:
    """A suit of black armour on its stand, horned, and by the glow in its visor not empty."""
    parts = [beam((-0.45, 0, 0.06), (0.45, 0, 0.06), 0.14, 0.12, "dark_wood", 10, (0, 0, 1), cuts=1), beam((0, -0.45, 0.06), (0, 0.45, 0.06), 0.14, 0.11, "dark_wood", 11, (0, 0, 1), cuts=1), beam((0, 0, 0.06), (0, 0, 1.30), 0.11, 0.11, "dark_wood", 12, cuts=2), *[beam((side * 0.30, 0, 0.10), (0.0, 0, 0.44), 0.07, 0.06, "wood", 13 + side, cuts=0) for side in (-1, 1)]]
    iron = "black_iron"
    # The breastplate with a face beaten into it, its skirt of lames.
    chest = [limb([(0, 0, 1.12), (0, -0.01, 1.30), (0, -0.02, 1.52), (0, 0, 1.68)], [(0.235, 0.165), (0.285, 0.215), (0.330, 0.225), (0.200, 0.135)], CLAY, iron), limb([(0, -0.165, 1.12), (0, -0.265, 1.36), (0, -0.20, 1.62)], [0.030, 0.045, 0.030], CLAY, iron, melt=0.05), *put(face_of(iron), (0, -0.205, 1.42), 0.30, (0, 0, 0))]
    parts += [sculpted(chest, 0.032, 1000, seed=16)]
    for row in range(4):
        wide = 0.262 + 0.034 * row
        line = [(wide * np.sin(a), -wide * 0.74 * np.cos(a), 1.10 - 0.095 * row) for a in np.linspace(-np.pi, np.pi, 17)]
        parts.append(pole([(x * 1.04, y * 1.04, z - 0.05) for x, y, z in line], [0.055] * 17, iron, 4, seed=20 + row, ends=(False, False)))
    parts += [ring((0, 0, 1.155), 0.245, 0.030, (0, 0, 0), "strap", 14, 30), screaming((0, -0.20, 1.15), 0.12, (0, 0, 0), "old_bronze", 31, 110, 0.5)]
    for side in (-1, 1):
        shoulder = [ball((side * 0.46, 0, 1.68), (0.215, 0.205, 0.145), CLAY, iron), ball((side * 0.52, 0, 1.58), (0.200, 0.190, 0.120), CLAY, iron, melt=0.012), ball((side * 0.55, 0, 1.48), (0.170, 0.165, 0.110), CLAY, iron, melt=0.012)]
        arm_of = [limb([(side * 0.50, 0, 1.50), (side * 0.565, -0.01, 1.28), (side * 0.58, -0.04, 1.20)], [0.090, 0.080, 0.085], CLAY, iron), limb([(side * 0.58, -0.04, 1.20), (side * 0.60, -0.12, 0.98)], [0.082, 0.064], CLAY, iron, melt=0.02), ball((side * 0.585, -0.02, 1.21), (0.095, 0.10, 0.075), CLAY, iron, melt=0.01)]
        parts += [sculpted(shoulder, 0.030, 330, seed=34 + side), sculpted(arm_of, 0.028, 300, seed=38 + side), *spikes([((side * 0.50, y, 1.76), (side * (0.60 + 0.04 * up), y * 1.7, 1.90 + 0.03 * up)) for up, y in ((0, -0.09), (1, 0.0), (0, 0.09))], 0.028, 42 + side * 3, iron), *remains.claw((side * 0.605, -0.14, 0.97), 0.20, (186, 0, 0), 0.4, 50 + side, "bone", 0.9)]
    parts += [lathe([(0.0, 1.60), (0.13, 1.64), (0.135, 1.74), (0.10, 1.80), (0.0, 1.80)], iron, 10, seed=56)] + [part.but(paint=iron if part.paint == "iron" else part.paint) for part in helmet((0, -0.01, 1.99), (0, 0, 0), 1.18, 57)]
    # What looks out: a bar of red behind the slit.
    parts += [beam((-0.105, -0.130, 2.043), (0.105, -0.130, 2.043), 0.040, 0.03, "ember", 58, cuts=0)]
    parts += [pole([(side * 0.13, 0.02, 2.13), (side * 0.30, 0.0, 2.17), (side * 0.42, -0.02, 2.28), (side * 0.44, 0.0, 2.50)], [0.060, 0.050, 0.034, 0.005], "horn", 7, 2, 60 + side, 0.08) for side in (-1, 1)]
    parts += [remains.rag(((-0.30, 0.20, 1.66), (0.30, 0.20, 1.66)), 1.15, "red_cloth", 64, 8, 7, 0.05, (0.05, 0.05, 0.05), 0.6, out=(0, 1, 0)), *remains.chain([(-0.22, -0.20, 1.58), (0.0, -0.27, 1.50), (0.22, -0.20, 1.58)], 0.055, 66), *remains.parchment((0.12, -0.305, 1.02), FRONT, 0.13, 0.24, 72), *remains.candle((-0.34, -0.10, 0.12), 0.12, 0.032, 74), remains.skull((0.30, -0.26, 0.12), 0.23, (-14, 0, 20), True, 200, seed=76)]
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.1, -0.25, 1.25), (0.22, 0.12, 0.25)),))


def crucible() -> Prop:
    """A crucible of molten metal hung from a crane, tipped so that it pours into a mould: a mask, for somebody to wear."""
    parts = [beam((-0.30, 0.30, 0.10), (1.28, 0.30, 0.10), 0.24, 0.20, "dark_wood", 10, (0, 0, 1), cuts=2), beam((1.05, -0.24, 0.09), (1.05, 0.86, 0.09), 0.24, 0.18, "dark_wood", 11, (0, 0, 1), cuts=1), beam((1.05, 0.30, 0.0), (1.05, 0.30, 3.00), 0.25, 0.25, "dark_wood", 12, cuts=3, rough=0.09), beam((-0.78, 0.30, 2.88), (1.24, 0.30, 2.90), 0.23, 0.20, "wood", 13, cuts=2, rough=0.09), beam((1.02, 0.30, 2.10), (0.34, 0.30, 2.80), 0.15, 0.14, "wood", 14, cuts=1), *[beam((1.05, 0.30 + side * 0.48, 0.12), (1.05, 0.30, 1.05), 0.13, 0.12, "wood", 16 + side, (1, 0, 0), cuts=1) for side in (-1, 1)]]
    parts += remains.chain([(-0.35, 0.30, 2.80), (-0.35, 0.30, 2.32)], 0.14, 20) + [pole([(-0.35 - 0.60, 0.30, 1.72), (-0.35 - 0.46, 0.30, 2.12), (-0.35, 0.30, 2.32), (-0.35 + 0.46, 0.30, 2.14), (-0.35 + 0.60, 0.30, 1.78)], [0.036] * 5, "iron", 6, 2, 24)]
    tip = turned((0, -24, 0))
    parts += [lathe([(0.0, -0.47), (0.30, -0.44), (0.44, -0.30), (0.52, 0.05), (0.60, 0.28), (0.585, 0.33), (0.50, 0.30), (0.44, 0.10), (0.0, 0.05)], "iron", 16, (-0.35, 0.30, 1.60), tip, 25, 0.02), lathe([(0.47, 0.20), (0.30, 0.235), (0.0, 0.24)], "lava", 14, (-0.35, 0.30, 1.60), tip, 26), band(0.505, tuple(np.array((-0.35, 0.30, 1.60)) + tip @ np.array((0, 0, -0.02))), 0.08, 0.02, tip, 16, 27)]
    parts += [screaming(tuple(np.array((-0.35, 0.30, 1.60)) + tip @ np.array((0.02, -0.47, -0.08))), 0.44, (0, -24, 0), "iron", 28, 280, 0.6)]
    parts += [pole([(-0.90, 0.30, 1.66), (-1.00, 0.30, 1.56), (-1.045, 0.30, 1.20), (-1.055, 0.30, 0.36)], [0.075, 0.075, 0.055, 0.075], "lava", 7, 2, 29, 0.10)]
    # The mould, a face hollowed out of it.
    parts += [beam((-1.52, 0.30, 0.13), (-0.58, 0.30, 0.13), 0.78, 0.26, "cave_stone", 30, (0, 0, 1), 0, 0.05, 1), *[beam((x0, y0, 0.31), (x1, y1, 0.31), 0.14, 0.13, "cave_stone", 31 + index, (0, 0, 1), 0, 0.06, 1) for index, (x0, y0, x1, y1) in enumerate(((-1.52, -0.02, -0.58, -0.02), (-1.52, 0.62, -0.58, 0.62), (-1.45, -0.02, -1.45, 0.62), (-0.65, -0.02, -0.65, 0.62)))], beam((-1.42, 0.30, 0.285), (-0.68, 0.30, 0.285), 0.56, 0.05, "lava", 36, (0, 0, 1), 0, 0, 0)]
    parts += [sculpted([*put(face_of("iron"), (0, 0, 0), 1.0), ball((0, 0.22, 0), (0.42, 0.14, 0.52), CLAY, "iron", melt=0.05)], 0.05, 280, (-0.20, -0.06, 0.20), turned((-52, 0, 12)), 0.40, 38), *hammer((0.34, 0.02, 0.03), (0.86, 0.12, 0.72), 40, 0.8), remains.skull((1.05, 0.14, 2.52), 0.27, (-4, 0, 6), True, 230, "charred", 44), *remains.shackle((0.68, 0.20, 2.62), 0.06, 0.014, (90, 0, 0), 45), *bones([((0.24, -0.16, 0.03), (0.56, -0.24, 0.03))], 0.024, 47)]
    return Prop(parts, 1024, mud=0.25, moss=0.0, shade_reach=0.4, stains=(Stain("soot", (-0.5, 0.3, 1.9), (0.6, 0.5, 0.3)),))


def chain_rack() -> Prop:
    """A frame hung with chains, hooks and shackles, one of them still in use."""
    parts = [beam((side * 1.0, 0, 0.05), (side * 0.99, 0, 2.30), 0.18, 0.18, "dark_wood", 10 + side, cuts=2, rough=0.09) for side in (-1, 1)] + [beam((side * 1.0, -0.50, 0.08), (side * 1.0, 0.50, 0.08), 0.20, 0.16, "dark_wood", 14 + side, (0, 0, 1), cuts=1) for side in (-1, 1)] + [beam((-1.20, 0, 2.23), (1.20, 0, 2.25), 0.20, 0.19, "wood", 18, cuts=3, rough=0.09), *[beam((side * 1.0, y * 0.42, 0.14), (side * 1.0, y * 0.05, 0.78), 0.10, 0.09, "wood", 20 + index, (side, 0, 0), cuts=0) for index, (side, y) in enumerate((side, y) for side in (-1, 1) for y in (-1, 1))]]
    for index, (x, low) in enumerate(((-0.72, 0.92), (-0.28, 0.52), (0.20, 1.15), (0.64, 0.70))):
        parts += remains.chain([(x, 0, 2.16), (x + 0.02, -0.02, (2.16 + low) / 2), (x, 0, low + 0.08)], 0.13, 30 + index * 6) + [remains.nail((x, -0.095, 2.24), FRONT, 0.03, 60 + index)]
        if index % 2:
            parts.append(pole([(x, 0, low + 0.09), (x + 0.01, 0, low - 0.10), (x + 0.10, 0, low - 0.22), (x + 0.21, 0, low - 0.16), (x + 0.24, 0, low + 0.03)], [0.020, 0.026, 0.026, 0.020, 0.003], "iron", 5, 2, 64 + index))
        else:
            parts += remains.shackle((x, 0, low - 0.09), 0.105, 0.022, (90, 0, 0), 68 + index)
    parts += remains.claw((-0.72, -0.01, 0.70), 0.25, (4, 0, 10), 1.2, 72, "bone", 0.7)
    parts += [remains.skull((0.885, -0.04, 0.42), 0.27, (10, 0, 12), True, 230, seed=80), sculpted([ball((0, 0, 0.0), (0.50, 0.32, 0.12), CLAY, "iron")], 0.09, 110, (0.22, -0.10, 0.0), seed=81), *[part for index, line in enumerate(([(-0.28, -0.12, 0.05), (0.02, -0.30, 0.11), (0.36, -0.16, 0.15), (0.66, -0.26, 0.05)], [(-0.12, 0.12, 0.10), (0.20, 0.02, 0.17), (0.50, 0.10, 0.12), (0.72, -0.04, 0.04)], [(0.02, -0.06, 0.15), (0.24, -0.20, 0.17), (0.46, -0.02, 0.17)])) for part in remains.chain(line, 0.12, 82 + index * 5)]]
    parts += remains.parchment((1.0, -0.10, 1.72), FRONT, 0.20, 0.30, 110) + [ring((-0.99, -0.12, 1.60), 0.10, 0.018, (90, 0, 0), "iron", 9, 112), remains.rope([(-1.0, -0.10, 1.95), (-0.88, -0.16, 1.30), (-0.96, -0.13, 0.95)], 0.020, 3, 113)]
    return Prop(parts, 1024, mud=0.3, moss=0.05, shade_reach=0.35, stains=(Stain("blood", (-0.72, 0, 0.8), (0.2, 0.2, 0.25)), Stain("blood", (0.8, 0, 0.55), (0.25, 0.2, 0.3)), Stain("blood", (-0.2, 0, 0.45), (0.2, 0.2, 0.25))))


def ingots() -> Prop:
    """Bars of black iron stacked crosswise, the newest still glowing on top; each has somebody's mark, or face, in it."""
    parts = []
    for row, (count, wide) in enumerate(((4, 1.46), (4, 1.44), (3, 1.28), (3, 1.26), (2, 0.96))):
        for index in range(count):
            off = (index - (count - 1) / 2) * 0.36
            hot = row == 4 or (row == 3 and index == 1)
            rng = np.random.default_rng(row * 7 + index)
            slip = rng.uniform(-0.04, 0.04)
            ends = ((-wide / 2 + slip, off, row * 0.2 + 0.1), (wide / 2 + slip, off, row * 0.2 + 0.1)) if row % 2 else ((off, -wide / 2 + slip, row * 0.2 + 0.1), (off, wide / 2 + slip, row * 0.2 + 0.1))
            bar = beam(*ends, 0.31, 0.195, "lava" if hot else "black_iron", 10 + row * 5 + index, (0, 0, 1), 0, 0.03, 1)
            # Cast bars are narrower on top.
            points = bar.points.copy()
            high = np.clip((points[:, 2] - row * 0.2) / 0.2, 0, 1)
            axis = 1 if row % 2 else 0
            points[:, axis] = off + (points[:, axis] - off) * (1 - 0.30 * high)
            parts.append(bar.but(points=points))
    parts += [sculpted([*put(face_of("black_iron"), (0, 0, 0), 1.0), ball((0, 0.24, 0), (0.40, 0.16, 0.50), CLAY, "black_iron", melt=0.05)], 0.06, 190, (x, -0.72 + row * 0.03, 0.095 + row * 0.2), None, 0.17, 60 + index) for index, (x, row) in enumerate(((-0.54, 0), (-0.18, 0), (0.18, 0), (0.54, 0), (-0.36, 2), (0.0, 2), (0.36, 2)))]
    parts += [pole([(0.70 + side * 0.03, -0.62, 0.02), (0.62 - side * 0.03, -0.46, 0.42), (0.56 + side * 0.05, -0.36, 0.70)], [0.014, 0.018, 0.012], "iron", 4, seed=80 + side) for side in (-1, 1)] + [remains.skull((-0.44, 0.0, 0.90), 0.24, (0, 0, -24), False, 200, "charred", 84), *remains.claw((0.62, 0.30, 0.86), 0.18, (-86, 0, 60), 0.6, 85, "charred")]
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.25, stains=(Stain("soot", (0, 0, 0.75), (0.7, 0.7, 0.14)),))


def trip_hammer() -> Prop:
    """A hammer the size of a man, lifted by a toothed wheel, over a block; whoever is slow with the plate goes flat too."""
    parts = [beam((-1.60, side * 0.42, 0.10), (1.62, side * 0.42, 0.10), 0.34, 0.20, "dark_wood", 10 + side, (0, 0, 1), cuts=2) for side in (-1, 1)] + [beam((x, -0.58, 0.12), (x, 0.58, 0.12), 0.26, 0.16, "dark_wood", 14 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-0.20, 0.72, 1.55))]
    parts += [beam((0.35, side * 0.42, 0.10), (0.35, side * 0.42, 2.02), 0.24, 0.22, "dark_wood", 18 + side, cuts=2, rough=0.09) for side in (-1, 1)] + [beam((0.35, -0.60, 2.06), (0.35, 0.60, 2.06), 0.30, 0.22, "wood", 22, (1, 0, 0), cuts=1), pole([(0.35, -0.44, 1.34), (0.35, 0.44, 1.34)], [0.055, 0.055], "iron", 7, seed=23)]
    parts += [pole([(1.10, 0, 1.04), (0.35, 0, 1.34), (-0.40, 0, 1.63), (-1.12, 0, 1.90)], [0.085, 0.125, 0.125, 0.110], "wood", 8, 1, 24, 0.05)] + [band(0.135, (x, 0, z), 0.08, 0.014, turned((0, 68, 0)), 8, 25 + index) for index, (x, z) in enumerate(((-0.30, 1.59), (0.75, 1.18)))]
    # The head, a fist-like block with a face that takes the blow.
    parts += [beam((-1.12, 0, 1.36), (-1.12, 0, 2.20), 0.66, 0.60, "black_iron", 28, bend=0, rough=0.04, cuts=1, narrow=0.86), *[beam((-1.12, 0, z), (-1.12, 0, z + 0.10), 0.74, 0.68, "old_bronze", 29 + index, bend=0, rough=0.02, cuts=0) for index, z in enumerate((1.42, 1.98))], screaming((-1.12, -0.29, 1.74), 0.44, (0, 0, 0), "black_iron", 31, 300, 0.7)]
    parts += [beam((-1.12, 0, 0.0), (-1.12, 0, 0.78), 1.0, 0.92, "cave_stone", 34, bend=0, rough=0.06, cuts=1, narrow=0.82), beam((-1.40, 0, 0.815), (-0.84, 0, 0.815), 0.46, 0.06, "lava", 35, (0, 0, 1), 0, 0.03, 0)] + remains.claw((-0.96, -0.30, 0.82), 0.22, (72, 0, 176), 0.8, 36, "gore", 0.3) + [pole([(-0.90, -0.46, 0.80), (-0.88, -0.50, 0.62), (-0.90, -0.49, 0.40)], [0.050, 0.030, 0.012], "gore", 6, seed=38, rough=0.2)]
    # The wheel, its teeth thigh bones shod with iron.
    parts += [lathe([(0.0, -0.13), (0.60, -0.13), (0.62, -0.08), (0.62, 0.08), (0.60, 0.13), (0.0, 0.13)], "dark_wood", 16, (1.25, 0, 0.90), turned((90, 0, 0)), 40, 0.03), band(0.625, (1.25, -0.02, 0.90), 0.09, 0.016, turned((90, 0, 0)), 16, 41)]
    parts += [pole([(1.25 + 0.58 * np.cos(a), 0, 0.90 + 0.58 * np.sin(a)), (1.25 + 0.80 * np.cos(a), 0, 0.90 + 0.80 * np.sin(a))], [0.085, 0.066], "iron", 6, seed=44 + index, rough=0.10) for index, a in enumerate(np.arange(8) * 0.785 + 0.18)] + [pole([(1.25, -0.60, 0.90), (1.25, 0.60, 0.90)], [0.070, 0.070], "iron", 8, seed=54)] + [beam((1.25, side * 0.48, 0.12), (1.25, side * 0.48, 1.06), 0.26, 0.15, "dark_wood", 56 + side, cuts=1) for side in (-1, 1)]
    parts += [screaming((1.25, -0.13, 0.90), 0.52, (0, 0, 0), "dark_wood", 60, 280, 0.5), remains.skull((0.35, -0.52, 1.70), 0.27, (-4, 0, 6), True, 230, seed=62), *remains.chain([(0.35, -0.55, 2.0), (-0.10, -0.50, 1.76), (-0.62, -0.34, 1.80)], 0.10, 64), remains.skull((-0.40, -0.44, 0.33), 0.26, (-14, 0, -20), True, 220, "charred", 70), *rubble([(-1.55, -0.50, 0.04, 0.10)], 72, "cave_stone")]
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (-0.95, -0.4, 0.7), (0.35, 0.2, 0.25)), Stain("blood", (-1.12, 0, 1.4), (0.4, 0.4, 0.12)), Stain("soot", (-1.12, 0, 1.0), (0.5, 0.5, 0.25))))


SHAPES = {
    "grim_anvil": anvil,
    "grim_armour_stand": armour_stand,
    "grim_chain_rack": chain_rack,
    "grim_crucible": crucible,
    "grim_forge_furnace": forge_furnace,
    "grim_grindstone": grindstone,
    "grim_ingots": ingots,
    "grim_quench_trough": quench_trough,
    "grim_trip_hammer": trip_hammer,
    "grim_weapon_heap": weapon_heap,
}
