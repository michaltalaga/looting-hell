"""The burning sands, where it rains fire on the blasphemers: a desert with what was here before Hell half buried in it."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from timber import band, beam, boards, wheel

from infernal.bits import CLAY, arm, bones, boulder, crystal, drift, noble_face, repainted, rubble, spikes


def dune() -> Prop:
    """A drift of sand with a sharp crest; whoever walked here last is still under it."""
    parts = [drift([(0, 0.15, 1.58, 0.78, 0.68), (-1.0, -0.35, 0.90, 0.60, 0.44), (1.08, -0.32, 0.84, 0.56, 0.36), (0.35, 0.30, 1.0, 0.45, 0.80)], "sand", 81, 520, 0.11)]
    parts += [arm((0.36, -0.50, 0.24), (14, 10, 12), 0.84, 82, "dead_skin", 260, 0.9), *remains.claw((-0.42, -0.70, 0.40), 0.21, (-24, -26, -20), 1.4, 83)]
    parts += [remains.skull((0.98, -0.62, 0.36), 0.26, (-24, 14, 24), True, 260, "old_bone", 86), *remains.ribs((-1.12, -0.52, 0.42), 0.44, (-54, 14, -24), 5, 87), *bones([((-0.72, -0.86, 0.10), (-0.36, -0.95, 0.06))], 0.022, 88), remains.rag(((0.24, -0.62, 0.42), (0.56, -0.66, 0.42)), 0.30, "cloth", 89, 4, 3, 0.02, (0.10, -0.10, 0))]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.5)


def colossus_head() -> Prop:
    """The head of a fallen giant's statue, sunk in the sand to its cheek, still wearing his crown."""
    forms = [*noble_face("sandstone"), limb([(-0.30, -0.06, -0.34), (-0.16, -0.27, -0.56), (0, -0.33, -0.68), (0.16, -0.27, -0.56), (0.30, -0.06, -0.34)], [0.10, 0.12, 0.11, 0.12, 0.10], CLAY, "sandstone", melt=0.06), *[limb([(x, -0.36, -0.42), (x * 0.9, -0.42, -0.62), (x * 0.7, -0.38, -0.76)], [0.045, 0.050, 0.020], CLAY, "sandstone", melt=0.02) for x in (-0.18, -0.06, 0.06, 0.18)]]
    # Its brow broke when it fell, and something got out of there.
    forms.append(ball((0.26, -0.20, 0.34), (0.13, 0.20, 0.17), CLAY, "hollow", turned((0, 24, 0)), melt=0.01, cut=True))
    turn = (-14, 24, 6)
    parts = [sculpted(forms, 0.030, 1500, (-0.16, 0.02, 1.06), turned(turn), 2.05, 10)]
    crown = [band(0.385, (0, 0.04, 0.27), 0.13, 0.05, sides=18, seed=11)]
    crown = [part.but(paint="old_gold") for part in crown] + [panel([(-0.075, 0), (0.075, 0), (0.05, 0.10), (0.0, 0.24 if index % 3 else 0.12), (-0.05, 0.10)], 0.04, "old_gold", (0.395 * np.cos(a), 0.04 + 0.395 * np.sin(a), 0.32), turned((0, 0, np.degrees(a) + 90)) @ turned((82, 0, 0)), 12 + index) for index, a in enumerate(np.linspace(0, 2 * np.pi, 11, endpoint=False))]
    parts += [part.but(points=part.points @ turned(turn).T * 2.05 + np.array((-0.16, 0.02, 1.06), np.float32), axes=turned(turn) @ part.axes, half=tuple(np.array(part.half) * 2.05)) for part in crown]
    parts += [drift([(0, 0.10, 1.55, 1.20, 0.36), (0.90, -0.55, 0.62, 0.55, 0.32), (-1.05, 0.10, 0.62, 0.75, 0.44)], "sand", 40, 340, 0.12)]
    parts += rubble([(-1.38, -0.92, 0.16, 0.26), (-1.05, -1.10, 0.10, 0.17), (1.20, -0.95, 0.14, 0.22), (0.50, -1.10, 0.08, 0.14)], 41, "sandstone", 60) + [remains.skull((0.02, -1.08, 0.24), 0.26, (-18, -8, 14), True, 230, seed=46)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.6, stains=(Stain("soot", (0.35, -0.6, 1.7), (0.4, 0.4, 0.5)),))


def sandalled(side: int, tall: float, seed: int) -> list[Part]:
    """One foot of the colossus in its sandal, broken off up its shin."""
    forms = [slab((0, -0.10, 0.10), (0.40, 0.92, 0.075), CLAY, "sandstone", rounding=0.05)]
    forms += [ball((0, 0.42, 0.40), (0.32, 0.40, 0.32), CLAY, "sandstone", melt=0.04), limb([(0, 0.32, 0.56), (0, -0.10, 0.44), (0, -0.52, 0.28)], [(0.30, 0.26), (0.34, 0.22), (0.36, 0.13)], CLAY, "sandstone", melt=0.10)]
    forms += [limb([(x, -0.50, 0.28), (x * 1.05, -0.74, 0.30), (x * 1.08, -0.95 + 0.22 * abs(x - side * -0.24), 0.22)], [thick, thick * 1.05, thick * 0.80], CLAY, "sandstone", melt=0.03) for x, thick in ((side * -0.24, 0.120), (side * -0.04, 0.085), (side * 0.10, 0.080), (side * 0.22, 0.075), (side * 0.32, 0.065))]
    forms += [limb([(0, 0.45, 0.50), (0, 0.46, tall * 0.55), (0, 0.44, tall)], [0.27, 0.33, 0.35], CLAY, "sandstone", melt=0.12)]
    forms += [slab((0.18 * side, 0.30, tall + 0.10), (0.34, 0.34, 0.20), CLAY, "hollow", turned((24, 30 * side, 14)), 0.03, melt=0.01, cut=True, lined=False)]
    forms += [limb([(-0.38, -0.18, 0.16), (0, -0.36, 0.42), (0.38, -0.18, 0.16)], [0.055, 0.060, 0.055], CLAY, "old_gold", melt=0.01)]
    forms += [limb([(-0.34, 0.46, high), (0, 0.10, high + 0.05), (0.34, 0.46, high)], [0.050, 0.055, 0.050], CLAY, "old_gold", melt=0.01) for high in (0.92, 1.50) if high < tall - 0.3]
    return [sculpted(forms, 0.050, 640, (side * 0.68, -0.05, 0.48), seed=seed)]


def giant_feet() -> Prop:
    """Two sandalled feet of a colossus on their plinth, the rest of it gone from the shins up, taking its name along."""
    parts = [beam((-1.60, 0, 0.09), (1.60, 0, 0.09), 2.64, 0.18, "rock", 10, (0, 0, 1), 0, 0.02, 2), beam((-1.48, 0, 0.34), (1.48, 0, 0.34), 2.42, 0.34, "masonry", 11, (0, 0, 1), 0, 0.015, 2)]
    parts += sandalled(-1, 2.05, 12) + sandalled(1, 1.30, 13)
    parts += [beam((-0.98 + index * 0.24, -1.225, 0.22), (-0.98 + index * 0.24 + lean, -1.225, 0.44), 0.05, 0.03, "old_gold", 20 + index, cuts=0, rough=0.02) for index, lean in enumerate((0.08, 0.0, -0.08, 0.10, 0.0, 0.06, -0.06, 0.0))]
    parts += [drift([(0.55, 1.25, 1.42, 0.62, 0.52), (-0.70, 1.15, 1.0, 0.55, 0.40), (1.55, 0.40, 0.55, 0.85, 0.36)], "sand", 40, 300, 0.12)]
    parts += rubble([(1.10, 0.95, 0.70, 0.30), (0.30, 1.00, 0.66, 0.24), (1.75, -0.50, 0.16, 0.25), (-1.30, 0.80, 0.60, 0.18)], 42, "sandstone", 70)
    parts += [remains.skull((x, y, 0.62), 0.23, (-8, 0, turn), jaw, 210, seed=50 + index) for index, (x, y, turn, jaw) in enumerate(((0.02, -1.02, 6, True), (-0.18, -0.90, -20, False), (0.20, -0.86, 24, True)))] + remains.candle((-1.32, -1.02, 0.51), 0.22, 0.045, 54) + remains.candle((-1.20, -1.10, 0.51), 0.13, 0.040, 55) + remains.candle((1.30, -1.05, 0.51), 0.18, 0.045, 56)
    parts += remains.chain([(-1.02, 0.02, 0.98), (-1.36, -0.20, 0.72), (-1.42, -0.42, 0.52)], 0.13, 57)
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.6)


def obelisk() -> Prop:
    """A needle of black stone three men high, signs burning down its face, those who read them out loud at its foot."""
    stem = [(0.670, 0.40), (0.60, 1.8), (0.52, 3.3), (0.425, 4.70), (0.03, 5.30)]
    quarter = turned((0, 0, 45))
    parts = [beam((-0.70, 0, 0.12), (0.70, 0, 0.12), 1.40, 0.24, "rock", 10, (0, 0, 1), 0, 0.03, 2), beam((-0.60, 0, 0.32), (0.60, 0, 0.32), 1.20, 0.18, "basalt", 11, (0, 0, 1), 0, 0.03, 1), lathe(stem[:4], "black_marble", 4, turn=quarter, seed=12, rough=0.012, smooth_skin=False, rounded=0.02), lathe([(0.435, 4.70), (0.44, 4.76), (0.02, 5.30)], "old_gold", 4, turn=quarter, seed=13, smooth_skin=False)]
    signs = [((-0.14, 0.10), (0.0, 0.18), (0.14, 0.10), (0.0, -0.16)), ((-0.12, 0.14), (0.12, 0.14), (-0.10, -0.12), (0.12, -0.12)), ((0.0, 0.18), (0.0, -0.18), (-0.13, -0.02), (0.13, 0.05)), ((-0.12, -0.14), (0.0, 0.16), (0.12, -0.14), (-0.06, -0.02))]
    for index in range(7):
        z = 0.95 + index * 0.52
        lean = np.interp(z, [each[1] for each in stem], [each[0] for each in stem]) * np.cos(np.pi / 4)
        size = 1.05 - 0.07 * index
        parts += [pole([(x * size, -lean - 0.004, z + up * size) for x, up in signs[(index * 3 + 1) % 4]], [0.026 * size] * 4, "ember", 4, seed=20 + index, ends=(True, True))]
    parts += remains.chain([(-0.52, -0.52, 1.30), (0.0, -0.60, 1.10), (0.52, -0.50, 1.36), (0.60, 0.10, 1.55)], 0.13, 40)
    parts += [drift([(0.42, 0.45, 0.82, 0.62, 0.42), (-0.20, 0.62, 0.45, 0.40, 0.30)], "sand", 50, 150, 0.10)]
    parts += [remains.skull((-0.30, -0.64, 0.34), 0.24, (30, 0, -10), True, 230, seed=51), remains.skull((0.42, -0.70, 0.12), 0.24, (-24, 16, 20), False, 210, seed=52), *remains.claw((0.10, -0.62, 0.42), 0.21, (12, 0, 6), 0.9, 53, "charred", 0.4), *bones([((-0.60, -0.66, 0.05), (-0.20, -0.70, 0.05))], 0.022, 54)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.5, stains=(Stain("soot", (0, -0.45, 2.4), (0.30, 0.2, 1.7)),))


def whale_bones() -> Prop:
    """The bones of a sea beast in the desert: a skull with a beak and a row of ribs too large for this world."""
    parts = [drift([(0, 0, 2.6, 0.72, 0.20), (-1.6, 0.15, 1.0, 0.68, 0.24), (1.3, -0.10, 1.2, 0.80, 0.16)], "sand", 1, 300, 0.14)]
    skull = [ball((-1.22, 0, 0.56), (0.50, 0.46, 0.44), CLAY, "bone"), limb([(-1.35, 0, 0.50), (-2.05, 0, 0.42), (-2.92, 0, 0.20)], [(0.34, 0.24), (0.21, 0.15), (0.05, 0.04)], CLAY, "bone", wide=(0, 1, 0), melt=0.10)]
    skull += [limb([(-1.05, side * 0.38, 0.26), (-1.75, side * 0.27, 0.12), (-2.75, side * 0.05, 0.05)], [0.10, 0.070, 0.035], CLAY, "bone", melt=0.02) for side in (-1, 1)]
    skull += [ball((-1.38, side * 0.42, 0.64), (0.17, 0.17, 0.15), CLAY, "hollow", melt=0.02, cut=True) for side in (-1, 1)] + [limb([(-1.62, side * 0.30, 0.72), (-1.36, side * 0.42, 0.82), (-1.06, side * 0.44, 0.70)], [0.05, 0.070, 0.05], CLAY, "bone", melt=0.03) for side in (-1, 1)] + [ball((-1.62, side * 0.07, 0.68), (0.13, 0.045, 0.08), CLAY, "hollow", melt=0.01, cut=True) for side in (-1, 1)]
    parts.append(sculpted(skull, 0.052, 900, seed=2))
    parts += spikes([((-1.85 - 0.17 * index, side * (0.185 - 0.025 * index), 0.32 - 0.030 * index), (-1.86 - 0.17 * index, side * (0.19 - 0.025 * index), 0.19 - 0.018 * index)) for index in range(6) for side in (-1, 1)], 0.030, 3, "old_bone")
    for index in range(7):
        x, reach = -0.42 + index * 0.44, 1.0 - abs(index - 1.8) * 0.125
        for side in (-1, 1):
            broken = (index, side) in ((2, -1), (5, 1))
            line = [(x, side * reach * 0.66, -0.05), (x + 0.03, side * reach * 0.88, reach * 0.62), (x + 0.06, side * reach * 0.78, reach * 1.22), (x + 0.10, side * reach * 0.40, reach * 1.66), (x + 0.12, side * 0.07, reach * 1.80)]
            radii = [0.045, 0.070, 0.074, 0.066, 0.055]
            parts.append(pole(line[2:] if broken else line, radii[2:] if broken else radii, "bone", 6, 2, 30 + index * 2 + side, 0.08))
        parts.append(sculpted([ball((0, 0, 0), (0.17, 0.12, 0.11), CLAY, "old_bone"), limb([(0.02, 0, 0.05), (0.09, 0, 0.27)], [0.055, 0.030], CLAY, "old_bone", melt=0.03), limb([(0, -0.24, 0.03), (0, 0.24, 0.03)], [0.040, 0.040], CLAY, "old_bone", melt=0.03)], 0.050, 60, (x + 0.12, 0, reach * 1.80), scale=0.65 + 0.35 * reach, seed=50 + index))
    parts += [sculpted([ball((0, 0, 0), (0.14 - 0.018 * index, 0.10 - 0.012 * index, 0.09 - 0.010 * index), CLAY, "old_bone"), limb([(0, 0, 0.03), (0.06, 0, 0.18 - 0.02 * index)], [0.04, 0.02], CLAY, "old_bone", melt=0.02)], 0.045, 44, (2.52 + index * 0.17, 0.03 * index, 0.70 - index * 0.15), seed=60 + index) for index in range(5)]
    parts += [remains.skull((-0.36, -0.72, 0.16), 0.26, (-16, 10, -18), True, 230, seed=66), *remains.claw((0.70, -0.74, 0.12), 0.22, (-40, 12, 10), 1.3, 67)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.5)


def scorched_wagon() -> Prop:
    """A wagon that didn't make it across: burnt hoops, one wheel off, its ox still in the shafts."""
    tilt = turned((0, 5, 0))
    bed = boards((-1.30, -0.60, 0.50), (0, 1.20, 0), (2.60, 0, 0), 5, 0.07, "charred", 10, 0.05, 0.08, lost=(3,), broken=(1,))
    bed += [beam((-1.30, side * 0.62, 0.70 + 0.21 * row), (1.30 - 0.5 * row * (side < 0), side * 0.64, 0.70 + 0.21 * row), 0.19, 0.045, "charred", 18 + row + side * 3, (0, side, 0), cuts=1, ends=("sawn", "broken")) for side in (-1, 1) for row in range(2)] + [beam((x, side * 0.67, 0.42), (x, side * 0.70, 1.10), 0.08, 0.06, "charred", 26 + index + side * 4, (0, side, 0), cuts=0) for side in (-1, 1) for index, x in enumerate((-1.15, 0.0, 1.15))]
    for index, (x, whole) in enumerate(((-1.05, True), (-0.35, True), (0.35, False), (1.05, True))):
        arc = [(x, 0.62 * np.cos(a), 0.98 + 1.04 * np.sin(a)) for a in np.linspace(0, np.pi if whole else np.pi * 0.42, 8 if whole else 4)]
        bed.append(pole(arc, [0.032] * len(arc), "charred", 5, seed=34 + index, rough=0.10))
    parts = all_moved(bed, (0, 0, 0), tilt)
    burnt = {"wood": "charred", "iron": "iron"}
    parts += [part for index, (x, y) in enumerate(((-0.82, -0.86), (-0.82, 0.80), (0.86, 0.80))) for part in repainted(wheel((x, y, 0.46), 0.46, (0.03, 1 if y > 0 else -1, 0), 8, 0.075, 40 + index * 12, broken=(3,) if index == 0 else ()), burnt)]
    parts += repainted(wheel((1.18, -1.08, 0.10), 0.46, (0.10, 0.16, 1), 8, 0.075, 80, broken=(1,), lost=(5,)), burnt) + [beam((x, -0.80, 0.46), (x, 0.80, 0.46), 0.10, 0.10, "charred", 92 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-0.82, 0.86))]
    parts += [remains.rag(((-1.05, 0.58, 1.48), (-0.30, 0.60, 1.50)), 0.85, "cloth", 96, 6, 5, 0.06, (0, 0.05, 0), out=(0, 1, 0)), remains.rag(((-1.06, -0.18, 1.95), (-0.34, -0.20, 1.98)), 0.75, "cloth", 97, 6, 5, 0.10, (0.05, -0.30, 0)), remains.rag(((-1.05, 0.0, 2.05), (-0.36, 0.0, 2.06)), 0.55, "cloth", 98, 5, 4, 0.10, (0, 0.34, 0), out=(0, 1, 0))]
    parts += [pole([(-1.28, side * 0.32, 0.62), (-2.34, side * 0.30, 0.12)], [0.050, 0.042], "charred", 6, seed=100 + side, rough=0.10) for side in (-1, 1)]
    parts += [*all_moved(remains.beast_skull((0, 0, 0), 0.46, (0, 0, 0), 380, 102), (-2.16, -0.06, 0.22), turned((-64, 0, -64))), *remains.ribs((-1.72, 0.04, 0.24), 0.50, (-78, 0, -90), 6, 110)]
    parts += [drift([(0.85, -0.85, 0.88, 0.55, 0.13), (-1.2, 0.2, 1.05, 0.50, 0.16)], "sand", 116, 150, 0.10), remains.skull((0.20, -0.86, 0.13), 0.24, (-20, 12, 12), True, 220, seed=118), *remains.claw((0.42, -0.62, 0.98), 0.20, (-60, 0, 6), 1.1, 119, "charred", 1.1)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.45, stains=(Stain("soot", (0, 0, 0), (1.6, 1.0, 0.10)),))


def fire_rain() -> Prop:
    """Where a flake of the burning rain came down on somebody: glass and sand thrown up round a glowing crater."""
    parts = [lathe([(1.30, -0.02), (1.12, 0.17), (0.96, 0.38), (0.84, 0.36), (0.66, 0.12), (0.0, 0.06)], "sand", 18, seed=1, rough=0.06), lathe([(0.68, 0.12), (0.0, 0.13)], "lava", 14, seed=2, rough=0.05)]
    for index, (degrees, tall) in enumerate(((20, 0.98), (52, 0.62), (75, 0.80), (130, 1.06), (165, 0.55), (190, 0.78), (228, 0.50), (250, 0.72), (292, 0.56), (310, 0.88), (345, 0.60))):
        a = np.radians(degrees)
        parts.append(crystal((0.86 * np.cos(a), 0.86 * np.sin(a), 0.14), 0.115, tall, "obsidian", (34 * -np.sin(a), 34 * np.cos(a), 0), 4, 0.35, 10 + index))
    parts += [boulder((0.05, 0.05, 0.26), (0.32, 0.30, 0.27), "lava_rock", 30, 150, 4), remains.skull((-0.34, -0.40, 0.24), 0.25, (-26, 10, -20), True, 230, "charred", 31), *remains.claw((0.30, -0.52, 0.20), 0.23, (-14, 14, 10), 1.3, 32, "charred", 0.8), *remains.claw((-0.56, 0.0, 0.18), 0.22, (0, -24, -40), 1.2, 33, "charred", 0.8)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.3, stains=(Stain("soot", (0, 0, 0.30), (1.0, 1.0, 0.16)),))


def bone_cactus() -> Prop:
    """A cactus grown out of a skeleton, red flowers in its ribs and on its hands."""
    def ribbed(points: list, radii: list[float], seed: int) -> list[Part]:
        """A stem in deep folds, thorns along them."""
        line, folds = np.array(points, np.float32), 9
        made = [sculpted([limb(points, radii, CLAY, "cactus"), *[ball(points[-1], (radii[-1] * 1.0, radii[-1] * 1.0, radii[-1] * 0.9), CLAY, "cactus", melt=0.03)]], 0.040, 260, seed=seed)]
        rng = np.random.default_rng(seed)
        for index in range(folds * 3):
            share = rng.uniform(0.08, 0.98) * (len(line) - 1)
            step = min(int(share), len(line) - 2)
            place = line[step] + (line[step + 1] - line[step]) * (share - step)
            radius, a = np.interp(share, range(len(radii)), radii), rng.uniform(0, 2 * np.pi)
            way = line[step + 1] - line[step]
            level = np.array((np.cos(a), np.sin(a), 0.2)) if abs(way[2]) > abs(way[0]) else np.array((0.1, np.cos(a), np.sin(a)))
            made += spikes([(tuple(place + level * radius * 0.9), tuple(place + level * (radius + 0.10)))], 0.009, seed + index, "bone", 3)
        return made

    parts = ribbed([(0, 0.04, -0.02), (0.02, 0.04, 0.7), (-0.01, 0.05, 1.5), (0, 0.04, 2.08)], [0.21, 0.235, 0.225, 0.17], 10)
    parts += ribbed([(-0.12, 0.04, 0.92), (-0.46, 0.03, 0.98), (-0.56, 0.02, 1.30), (-0.56, 0.02, 1.72)], [0.12, 0.13, 0.135, 0.105], 60) + ribbed([(0.12, 0.04, 1.22), (0.46, 0.03, 1.28), (0.56, 0.02, 1.56), (0.55, 0.02, 1.96)], [0.12, 0.13, 0.130, 0.10], 110)
    parts += [remains.skull((0, -0.24, 1.68), 0.30, (-10, 6, 6), True, 320, seed=160), *remains.ribs((0, -0.22, 1.26), 0.46, (-4, 0, 0), 6, 161), *remains.claw((-0.44, -0.20, 1.10), 0.21, (-20, 30, -20), 1.6, 163, grip=0.6), *remains.claw((0.40, -0.22, 1.34), 0.21, (-10, -20, 14), 1.5, 164, grip=0.6), *bones([((-0.10, -0.24, 0.88), (-0.16, -0.36, 0.44)), ((0.10, -0.24, 0.88), (0.18, -0.34, 0.42)), ((-0.16, -0.36, 0.44), (-0.14, -0.30, 0.06)), ((0.18, -0.34, 0.42), (0.17, -0.40, 0.06))], 0.026, 165)]
    for index, at in enumerate(((-0.56, 0.02, 1.84), (0.55, 0.02, 2.08), (0.05, -0.36, 1.30), (0.02, 0.03, 2.26))):
        petals = [panel([(0, 0), (0.045, 0.06), (0.03, 0.13), (0, 0.15), (-0.03, 0.13), (-0.045, 0.06)], 0.008, "red_cloth", at, turned((0, 0, 60 * petal)) @ turned((52, 0, 0)), 180 + index * 7 + petal) for petal in range(6)]
        parts += petals
    parts += [drift([(0, 0, 0.60, 0.50, 0.16)], "sand", 230, 100, 0.07), remains.skull((0.38, -0.36, 0.12), 0.20, (-24, 10, 24), False, 180, "old_bone", 231)]
    return Prop(parts, 1024, mud=0, moss=0, shade_reach=0.35)


SHAPES = {
    "grim_bone_cactus": bone_cactus,
    "grim_colossus_head": colossus_head,
    "grim_dune": dune,
    "grim_fire_rain": fire_rain,
    "grim_giant_feet": giant_feet,
    "grim_obelisk": obelisk,
    "grim_scorched_wagon": scorched_wagon,
    "grim_whale_bones": whale_bones,
}
