"""What Hell carves of itself: idols, monsters in stone, the seats and basins of those it worships."""
import numpy as np

import remains
from forms import ball, cut_off, limb, slab
from part import Prop, Stain, all_moved, lathe, pole, turned
from sculpted import sculpted
from timber import beam
from walls import FRONT
from woods import face_of

from infernal.bits import CLAY, arm, devil_face, feathered, hound_head, put, ring, rubble, screaming, spikes
from infernal.chapel import running
from infernal.fair import horned
from infernal.vault import strewn


def blood_fountain() -> Prop:
    """Two basins on a column of the drowned, a devil's head above them that never stops being sick."""
    stone = "lime"
    parts = [lathe([(1.60, 0.0), (1.60, 0.10), (1.46, 0.16), (1.44, 0.44), (1.56, 0.62), (1.60, 0.86), (1.54, 0.96), (1.34, 0.96), (1.24, 0.86), (1.12, 0.62), (0.0, 0.58)], stone, 24, seed=10, rough=0.012), lathe([(0.0, 0.0), (1.20, 0.0), (0.0, 0.01)], "gore", 18, (0, 0, 0.73), seed=11)]
    parts += [lathe([(0.0, 1.30), (0.40, 1.34), (0.78, 1.50), (1.06, 1.74), (1.10, 1.92), (1.04, 1.97), (0.97, 1.90), (0.86, 1.68), (0.0, 1.62)], stone, 22, seed=12, rough=0.012), lathe([(0.0, 0.0), (0.94, 0.0), (0.0, 0.01)], "gore", 16, (0, 0, 1.73), seed=13)]
    # The column: those who tried to climb out, turned to stone at it.
    column = [limb([(0, 0, 0.50), (0, 0, 1.0), (0, 0, 1.45)], [0.44, 0.33, 0.42], CLAY, stone)] + [form for a in np.linspace(0, 360, 5, endpoint=False) for form in put(face_of(stone), (0.29 * np.sin(np.radians(a)), -0.29 * np.cos(np.radians(a)), 1.02), 0.52, (-4, 0, float(a)))]
    column += [limb([(0.40 * np.sin(a), -0.40 * np.cos(a), 0.62), (0.44 * np.sin(a), -0.44 * np.cos(a), 1.02), (0.52 * np.sin(a), -0.52 * np.cos(a), 1.40)], [0.075, 0.055, 0.045], CLAY, stone, melt=0.05) for a in np.radians((36, 108, 180, 252, 324))]
    parts.append(sculpted(column, 0.045, 1500, seed=14))
    head = [ball((0, 0.04, 0.0), (0.40, 0.42, 0.46), CLAY, stone), limb([(0, 0.02, -0.40), (0, 0.04, -0.80)], [0.24, 0.34], CLAY, stone, melt=0.08), *put(devil_face(stone), (0, -0.30, 0.02), 0.98)]
    head += [limb([(side * 0.36, 0.0, 0.10), (side * 0.52, 0.06, 0.16), (side * 0.62, 0.12, 0.10)], [(0.09, 0.05), (0.07, 0.035), 0.012], CLAY, stone, (0, 0, 1), melt=0.04) for side in (-1, 1)]
    parts += [sculpted(head, 0.040, 1700, (0, 0.04, 2.44), seed=20)] + [pole([(side * 0.22, -0.02, 2.80), (side * 0.42, -0.04, 2.90), (side * 0.50, -0.08, 3.18)], [0.095, 0.070, 0.008], "goat_horn", 7, 2, 21 + side) for side in (-1, 1)]
    parts += [pole([(x, -0.44, 2.30), (x * 1.2, -0.62, 2.16), (x * 1.3, -0.68, 1.74)], [thick, thick * 0.9, thick * 1.2], "gore", 6, 2, 24 + index, 0.10) for index, (x, thick) in enumerate(((-0.05, 0.055), (0.04, 0.075), (0.11, 0.035)))]
    # It runs over the upper rim into the lower basin, and over that one too.
    for index, turn in enumerate((-72, 18, 100, 196, 268)):
        a = np.radians(turn)
        way = np.array((np.cos(a), np.sin(a), 0.0))
        parts.append(pole([tuple(way * 0.98 + (0, 0, 1.93)), tuple(way * 1.12 + (0, 0, 1.94)), tuple(way * 1.17 + (0, 0, 1.70)), tuple(way * 1.18 + (0, 0, 0.74))], [0.045, 0.050, 0.040, 0.050], "gore", 6, 2, 30 + index, 0.10))
    parts += [pole([tuple(np.array((np.cos(a), np.sin(a), 0)) * 1.40 + (0, 0, 0.95)), tuple(np.array((np.cos(a), np.sin(a), 0)) * 1.61 + (0, 0, 0.93)), tuple(np.array((np.cos(a), np.sin(a), 0)) * 1.55 + (0, 0, 0.50))], [0.050, 0.040, 0.020], "gore", 5, 1, 36 + index) for index, a in enumerate(np.radians((-60, -112, 40)))]
    parts += [arm((-0.62, -0.72, 0.62), (24, 0, 20), 0.56, 40, "gore", grip=1.0), remains.skull((0.42, -0.86, 0.84), 0.28, (-24, 0, -14), True, 260, "gore", 41), *remains.claw((-0.30, -1.44, 1.02), 0.22, (-64, 0, 10), 1.1, 42), remains.skull((1.02, -1.22, 1.08), 0.26, (-6, 0, 30), True, 240, seed=44), *remains.candle((-1.10, -1.00, 0.95), 0.16, 0.042, 45), *remains.candle((-1.22, -0.84, 0.95), 0.10, 0.036, 47), *remains.candle((1.38, -0.44, 0.95), 0.12, 0.038, 49)]
    parts += [screaming((1.50 * np.sin(a), -1.50 * np.cos(a), 0.56), 0.46, (0, 0, float(np.degrees(a))), stone, 52 + index, 240, 0.8) for index, a in enumerate(np.linspace(0, 2 * np.pi, 8, endpoint=False))]
    stains = (Stain("blood", (0, -0.5, 1.95), (0.5, 0.4, 0.3)), Stain("blood", (0, 0, 0.9), (1.5, 1.5, 0.25)), Stain("blood", (0, -1.5, 0.2), (1.0, 0.3, 0.25)))
    return Prop(parts, 2048, mud=0.3, moss=0.3, shade_reach=0.5, stains=stains)


def bone_throne() -> Prop:
    """A throne nobody was asked to give for: its back the thighs of a regiment, its arms their officers'."""
    rng = np.random.default_rng(12)
    parts = [beam((-0.92, 0.0, 0.10), (0.92, 0.0, 0.10), 1.92, 0.21, "basalt", 10, (0, 0, 1), cuts=1, rough=0.03), beam((-0.78, 0.06, 0.62), (0.78, 0.06, 0.62), 0.86, 1.26, "charred", 11, cuts=0), beam((-0.62, 0.72, 0.9), (-0.30, 0.86, 2.7), 0.20, 0.10, "charred", 12), beam((0.62, 0.72, 0.9), (0.30, 0.86, 2.7), 0.20, 0.10, "charred", 13), beam((0, 0.74, 0.8), (0, 0.88, 2.85), 0.34, 0.12, "charred", 14)]
    # The seat's front and sides: long bones set upright between courses of skulls.
    for index in range(9):
        x = -0.74 + index * 0.185
        parts.append(remains.bone((x, -0.62, 0.24), (x + rng.uniform(-0.03, 0.03), -0.60, 0.86), 0.042, 20 + index))
    parts += [remains.bone((side * 0.86, y, 0.24), (side * 0.85, y + rng.uniform(-0.03, 0.03), 0.92), 0.044, 34 + index * 2 + (side > 0)) for side in (-1, 1) for index, y in enumerate((-0.36, -0.10, 0.16, 0.42))]
    parts += [remains.skull((x, -0.70, 1.00), 0.30, (-4, 0, turn), index != 1, 270, "bone" if index % 2 else "old_bone", 44 + index) for index, (x, turn) in enumerate(((-0.66, 12), (-0.33, 5), (0.0, 0), (0.33, -6), (0.66, -12)))]
    parts += [sculpted([slab((0, 0, 0), (0.68, 0.56, 0.085), CLAY, "red_cloth", rounding=0.07), ball((0.1, -0.05, 0.10), (0.34, 0.28, 0.08), CLAY, "red_cloth", cut=True)], 0.05, 300, (0, 0.02, 1.10), seed=50), remains.rag(((-0.52, -0.52, 1.14), (0.52, -0.52, 1.14)), 0.34, "red_cloth", 51, 9, 4, 0.02, ragged=0.5, fold=0.03)]
    # The arms.
    for side in (-1, 1):
        parts += [remains.bone((side * 0.84, 0.66, 1.52), (side * 0.88, -0.62, 1.48), 0.062, 54 + side), remains.bone((side * 0.86, -0.46, 0.92), (side * 0.88, -0.50, 1.44), 0.050, 57 + side), remains.bone((side * 0.84, 0.10, 0.92), (side * 0.86, 0.04, 1.46), 0.046, 60 + side), remains.skull((side * 0.88, -0.74, 1.54), 0.32, (-4, 0, -side * 8), True, 320, seed=63 + side), *remains.claw((side * 0.88, -0.40, 1.60), 0.22, (-84, 0, side * 6), 1.3, 66 + side * 2)]
    # The back: a fan of thighs with their knuckles up, two rows, skulls where they meet.
    for index, a in enumerate(np.radians(np.linspace(-46, 46, 13))):
        root = np.array((0.52 * np.sin(a), 0.74, 1.12))
        long = 1.78 - 0.62 * abs(np.sin(a)) ** 1.4 + (0.10 if index % 2 else -0.04)
        parts.append(remains.bone(tuple(root), tuple(root + (np.sin(a) * long * 0.62, 0.20, np.cos(a * 0.6) * long)), 0.058, 72 + index))
    parts += [remains.bone((0.30 * np.sin(a), 0.66, 1.16), (0.30 * np.sin(a) + 0.62 * np.sin(a), 0.76, 1.16 + 1.02 * np.cos(a * 0.7)), 0.048, 90 + index) for index, a in enumerate(np.radians(np.linspace(-40, 40, 8)))]
    parts += [remains.skull((x, 0.62 + 0.05 * (z - 1.3), z), size, (-4, 0, -x * 26), index % 3 != 1, 260, "old_bone" if index % 2 else "bone", 100 + index) for index, (x, z, size) in enumerate(((-0.40, 1.36, 0.28), (0.40, 1.36, 0.28), (-0.20, 1.62, 0.27), (0.20, 1.62, 0.27), (0.0, 1.90, 0.30), (-0.58, 1.72, 0.25), (0.58, 1.72, 0.25)))]
    parts += remains.ribs((0, 0.66, 2.20), 0.52, (-6, 0, 0), 6, 110) + all_moved(horned((0, 0, 0), 0.50, 114), (0, 0.72, 2.72))
    parts += remains.chain([(-0.88, -0.66, 1.38), (-0.52, -0.78, 1.22), (-0.30, -0.80, 0.90)], 0.10, 120) + remains.shackle((-0.30, -0.80, 0.80), 0.075, 0.018, (90, 0, 0), 122) + remains.shackle((0.88, -0.10, 1.48), 0.095, 0.020, (0, 0, 0), 124) + remains.candle((-0.80, -0.86, 0.20), 0.18, 0.044, 126) + remains.candle((0.62, -0.90, 0.20), 0.12, 0.040, 128) + remains.candle((0.76, -0.84, 0.20), 0.20, 0.044, 130)
    return Prop(parts, 2048, mud=0.3, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (0, -0.3, 1.05), (0.5, 0.45, 0.2)), Stain("blood", (0.1, -0.75, 0.5), (0.4, 0.2, 0.5))))


def broken_angel() -> Prop:
    """An angel somebody took the head and a wing off, then poured pitch over; it still prays."""
    stone = "marble"
    parts = [lathe([(0.80, 0.0), (0.80, 0.10), (0.72, 0.15), (0.70, 0.30), (0.76, 0.35), (0.74, 0.42), (0.0, 0.43)], "lime", 18, seed=10, rough=0.012)]
    gown = [limb([(0, 0.02, 0.40), (0, 0.0, 0.90), (0, 0.02, 1.44)], [(0.44, 0.38), (0.31, 0.27), (0.225, 0.175)], CLAY, stone), limb([(0, 0.02, 1.42), (0, 0.0, 1.70), (0, 0.03, 2.02)], [(0.225, 0.165), (0.265, 0.185), (0.250, 0.135)], CLAY, stone, melt=0.05), limb([(0, 0.03, 2.02), (0, 0.02, 2.20), (0.01, 0.01, 2.30)], [0.120, 0.080, 0.085], CLAY, stone, melt=0.05)]
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 17, endpoint=False)):
        swing = 0.10 * np.sin(index * 2.3)
        gown.append(limb([(0.19 * np.sin(a), -0.15 * np.cos(a), 1.44), (0.31 * np.sin(a + swing), -0.27 * np.cos(a + swing), 0.92), (0.46 * np.sin(a + swing), -0.41 * np.cos(a + swing), 0.40)], [0.026, 0.046, 0.062], CLAY, stone, melt=0.030))
    # Its arms, folded over the breast in wide sleeves.
    for side in (-1, 1):
        gown += [limb([(side * 0.25, 0.02, 1.96), (side * 0.36, -0.10, 1.66), (side * 0.13, -0.30, 1.66)], [0.090, 0.095, 0.080], CLAY, stone, melt=0.04), limb([(side * 0.36, -0.09, 1.66), (side * 0.30, -0.20, 1.50), (side * 0.20, -0.26, 1.24)], [(0.05, 0.10), (0.045, 0.09), (0.02, 0.03)], CLAY, stone, melt=0.04), limb([(side * 0.10, -0.31, 1.66), (side * 0.025, -0.345, 1.76), (side * 0.012, -0.35, 1.92)], [0.050, (0.028, 0.050), (0.016, 0.024)], CLAY, stone, melt=0.02)]
    gown += [cut_off((0.0, 0.0, 2.235), (0.35, -0.2, 1.0), 0.4, CLAY, stone), limb([(-0.28, -0.22, 1.30), (-0.05, -0.30, 1.06), (0.10, -0.32, 0.72)], [0.016, 0.020, 0.012], CLAY, "pit", cut=True, lined=True)]
    wing = feathered((-0.13, 0.17, 1.86), (-0.58, 0.32, 2.52), [(-0.90, 0.36, 0.96), (-0.99, 0.36, 1.18), (-0.98, 0.34, 1.44), (-0.80, 0.34, 0.84), (-0.66, 0.32, 0.80), (-0.50, 0.30, 0.86), (-0.34, 0.26, 0.98)], stone, 0.115)
    stump = [limb([(0.13, 0.17, 1.86), (0.34, 0.26, 2.12), (0.46, 0.30, 2.24)], [0.095, 0.085, 0.080], CLAY, stone, melt=0.04), limb([(0.24, 0.22, 1.96), (0.36, 0.28, 1.70), (0.40, 0.30, 1.52)], [(0.11, 0.030), (0.10, 0.026), (0.05, 0.016)], CLAY, stone, melt=0.02), limb([(0.34, 0.25, 2.06), (0.52, 0.30, 1.90), (0.58, 0.32, 1.76)], [(0.09, 0.030), (0.08, 0.024), (0.04, 0.016)], CLAY, stone, melt=0.02), cut_off((0.42, 0.28, 2.20), (0.8, 0.1, 0.6), 0.3, CLAY, stone)]
    parts += [sculpted(gown, 0.030, 2600, seed=14), sculpted(wing, 0.030, 1500, seed=15), sculpted(stump, 0.030, 320, seed=16)]
    # The pitch over its shoulders.
    parts += [sculpted([ball((0.0, 0.02, 2.05), (0.31, 0.20, 0.10), CLAY, "ink"), ball((0.01, 0.0, 2.215), (0.095, 0.095, 0.035), CLAY, "ink", melt=0.08), *[limb([(x, -0.13, 2.04), (x * 1.10, -0.215, 1.90), (x * 1.12, -0.225, 1.90 - drop)], [0.055, 0.040, 0.030], CLAY, "ink", melt=0.03) for x, drop in ((-0.22, 0.22), (-0.10, 0.10), (0.08, 0.14), (0.20, 0.30))], limb([(0.28, 0.02, 2.02), (0.36, -0.10, 1.80), (0.44, -0.12, 1.56)], [0.05, 0.035, 0.022], CLAY, "ink", melt=0.03)], 0.030, 620, seed=18)]
    # The head it lost, laid at its feet, and the wing.
    parts += [sculpted([ball((0, 0.02, 0.0), (0.105, 0.125, 0.14), CLAY, stone), limb([(0, -0.10, 0.03), (0, -0.135, -0.02)], [0.016, 0.022], CLAY, stone, melt=0.015), *[ball((side * 0.040, -0.105, 0.025), (0.024, 0.020, 0.012), CLAY, "hollow", cut=True, lined=True) for side in (-1, 1)], ball((0, 0.05, 0.03), (0.125, 0.115, 0.135), CLAY, stone, melt=0.03)], 0.020, 340, (0.42, -0.46, 0.55), turned((-20, 34, 20)), 1.25, 20)]
    parts += [part for index, (x, y, turn) in enumerate(((0.80, 0.30, 70), (0.74, 0.02, 110), (0.92, 0.16, 84))) for part in (sculpted(feathered((0, 0, 0), (0.05, 0, 0.1), [(0.02, 0, -0.62)], stone, 0.105)[1:2], 0.030, 70, (x, y, 0.07 + 0.03 * index), turned((84, turn, 0)), 1.0, 22 + index),)]
    parts += [*remains.candle((-0.42, -0.50, 0.43), 0.15, 0.042, 30), *remains.candle((-0.54, -0.36, 0.43), 0.09, 0.036, 32), *remains.candle((0.04, -0.66, 0.43), 0.11, 0.036, 34), *remains.parchment((0.0, -0.715, 0.24), FRONT, 0.22, 0.24, 36)]
    return Prop(parts, 1024, mud=0.35, moss=0.55, shade_reach=0.35, stains=(Stain("blood", (0.42, -0.45, 0.42), (0.22, 0.2, 0.08)), Stain("soot", (-0.45, -0.4, 0.8), (0.2, 0.2, 0.4))))


def cerberus() -> Prop:
    """The hound at the door of Hell in stone, three heads, three collars, one of its chains broken."""
    stone = "basalt"
    parts = [beam((-1.55, 0, 0.17), (1.55, 0, 0.17), 3.14, 0.35, "cave_stone", 10, (0, 0, 1), cuts=2, rough=0.03), beam((-1.38, 0.0, 0.40), (1.38, 0.0, 0.40), 2.80, 0.14, "hell_blocks", 11, (0, 0, 1), cuts=2, rough=0.03)]
    body = [limb([(0, 1.02, 0.92), (0, 0.46, 1.16), (0, -0.20, 1.50)], [(0.62, 0.52), (0.60, 0.56), (0.66, 0.56)], CLAY, stone), ball((0, -0.36, 1.46), (0.66, 0.44, 0.56), CLAY, stone, melt=0.12)]
    for side in (-1, 1):
        body += [ball((side * 0.62, 0.70, 0.88), (0.34, 0.56, 0.48), CLAY, stone, turned((18, 0, 0)), melt=0.08), limb([(side * 0.74, 0.24, 0.74), (side * 0.80, 0.02, 0.62), (side * 0.80, -0.24, 0.56)], [0.20, 0.16, 0.15], CLAY, stone, melt=0.06), limb([(side * 0.50, -0.46, 1.42), (side * 0.56, -0.64, 1.02), (side * 0.56, -0.74, 0.62)], [0.27, 0.19, 0.155], CLAY, stone, melt=0.08)]
        body += [limb([(side * x, y, 0.58), (side * x, y - 0.16, 0.56)], [0.085, 0.070], CLAY, stone, melt=0.03) for x, y in ((0.45, -0.84), (0.56, -0.88), (0.67, -0.84), (0.70, -0.34), (0.81, -0.38), (0.91, -0.34))]
        body += [limb([(side * 0.50, 0.50 + 0.16 * index, 1.48 - 0.10 * index), (side * 0.64, 0.42 + 0.16 * index, 1.22 - 0.07 * index), (side * 0.56, 0.34 + 0.15 * index, 0.98)], [0.030, 0.040, 0.020], CLAY, stone, melt=0.05) for index in range(3)]
    body += [limb([(0, 1.18, 0.80), (0.34, 1.42, 0.58), (0.86, 1.36, 0.56), (1.18, 0.96, 0.58)], [0.16, 0.12, 0.095, 0.03], CLAY, stone, melt=0.05)]
    heads = ((-0.62, -0.62, 2.02, 30, -4, 0.86), (0.0, -0.74, 2.34, 0, -8, 0.98), (0.62, -0.62, 2.02, -34, 2, 0.86))
    for x, y, z, turn, tilt, size in heads:
        body += [limb([(x * 0.45, -0.24, 1.62), (x * 0.80, -0.36, 1.78), (x, y + 0.16, z - 0.02)], [0.34, 0.28, 0.23], CLAY, stone, melt=0.09)] + put(hound_head(stone), (x, y, z), size, (tilt, 0, turn))
    parts.append(sculpted(body, 0.055, 4600, seed=20))
    for index, (x, y, z, turn, tilt, size) in enumerate(heads):
        middle = np.array((x * 0.78, -0.36, z - 0.27))
        parts += [ring(tuple(middle), 0.33 if index != 1 else 0.36, 0.052, (52, 0, turn * 0.7), "old_bronze", 16, 30 + index, 6)]
        around = turned((52, 0, turn * 0.7))
        reach = 0.36 if index != 1 else 0.39
        parts += spikes([(tuple(middle + around @ (reach * np.sin(b), -reach * np.cos(b), 0)), tuple(middle + around @ ((reach + 0.17) * np.sin(b), -(reach + 0.17) * np.cos(b), 0.0))) for b in np.radians((-60, -20, 20, 60))], 0.040, 40 + index * 6, "old_bronze")
    parts += remains.chain([(0.62, -0.80, 1.62), (0.86, -1.06, 1.10), (0.98, -1.26, 0.52)], 0.20, 60) + remains.chain([(-0.62, -0.80, 1.62), (-0.70, -0.98, 1.30), (-0.68, -1.02, 0.98)], 0.20, 64)
    parts += [ring((1.02, -1.40, 0.50), 0.13, 0.030, (76, 0, 20), "iron", 10, 68), arm((0.12, -1.28, 0.50), (74, 0, 24), 0.60, 70, grip=0.7), remains.skull((-0.26, -1.32, 0.60), 0.30, (-16, 0, 14), True, 260, seed=71), remains.skull((-1.22, -1.24, 0.60), 0.27, (-10, 0, -20), True, 240, "old_bone", 72), *[remains.bone((x, -1.34, 0.50), (x + 0.36, -1.18, 0.51), 0.034, 74 + index) for index, x in enumerate((-0.86, 0.46))], *remains.candle((1.30, -1.36, 0.46), 0.18, 0.046, 78), *remains.candle((1.38, -1.18, 0.46), 0.11, 0.040, 80), *remains.parchment((-0.52, -1.575, 0.22), FRONT, 0.30, 0.26, 82)]
    parts += running([(0.04, -1.26, 2.02, 0.20)], 84)
    stains = (Stain("blood", (0, -1.4, 2.15), (0.2, 0.3, 0.2)), Stain("blood", (0.0, -1.25, 0.5), (0.7, 0.4, 0.12)), Stain("blood", (0, -0.8, 1.4), (0.25, 0.35, 0.6)))
    return Prop(parts, 2048, mud=0.4, moss=0.45, shade_reach=0.6, stains=stains)


def demon_statue() -> Prop:
    """A devil crouching on its block with its wings folded, its horns and eyes gilded; fingers have been left at its feet."""
    stone = "cave_stone"
    parts = [beam((-0.94, 0, 0.62), (0.94, 0, 0.62), 0.94, 1.70, "dis_brick", 10, cuts=2, rough=0.02), beam((-1.04, 0, 0.09), (1.04, 0, 0.09), 1.94, 0.19, "basalt", 11, (0, 0, 1), cuts=2, rough=0.03), beam((-1.03, 0, 1.18), (1.03, 0, 1.18), 1.92, 0.20, "basalt", 12, (0, 0, 1), cuts=2, rough=0.03)]
    z0 = 1.28
    body = [limb([(0, 0.30, z0 + 0.34), (0, 0.22, z0 + 0.72), (0, -0.06, z0 + 1.14)], [(0.32, 0.27), (0.29, 0.24), (0.42, 0.27)], CLAY, stone), *[ball((side * 0.17, -0.27, z0 + 1.10), (0.19, 0.10, 0.13), CLAY, stone, melt=0.05) for side in (-1, 1)]]
    for side in (-1, 1):
        body += [limb([(side * 0.22, 0.26, z0 + 0.36), (side * 0.56, -0.26, z0 + 0.66), (side * 0.46, -0.10, z0 + 0.16), (side * 0.48, -0.36, z0 + 0.08)], [0.21, 0.175, 0.115, 0.095], CLAY, stone, melt=0.06), limb([(side * 0.40, -0.04, z0 + 1.20), (side * 0.60, -0.16, z0 + 0.84), (side * 0.27, -0.50, z0 + 0.44), (side * 0.20, -0.58, z0 + 0.12)], [0.165, 0.115, 0.095, 0.080], CLAY, stone, melt=0.05)]
        body += [limb([(side * (0.48 + x), -0.40, z0 + 0.09), (side * (0.48 + x * 1.6), -0.62, z0 + 0.09), (side * (0.48 + x * 1.8), -0.74, z0 + 0.02)], [0.060, 0.045, 0.012], CLAY, stone, melt=0.03) for x in (-0.08, 0.0, 0.08)] + [limb([(side * (0.20 + x), -0.60, z0 + 0.12), (side * (0.20 + x * 1.5), -0.76, z0 + 0.08), (side * (0.20 + x * 1.6), -0.86, z0 - 0.06)], [0.045, 0.034, 0.010], CLAY, stone, melt=0.02) for x in (-0.08, -0.025, 0.03, 0.085)]
    head = [ball((0, 0.06, 0.02), (0.38, 0.42, 0.42), CLAY, stone, melt=0.08), *put(devil_face(stone), (0, -0.26, 0.0), 0.98), limb([(0, -0.38, -0.36), (0, -0.50, -0.52)], [0.075, 0.012], CLAY, stone, melt=0.05)] + [limb([(side * 0.32, 0.02, 0.06), (side * 0.52, 0.10, 0.18), (side * 0.66, 0.18, 0.34)], [(0.11, 0.05), (0.08, 0.035), 0.012], CLAY, stone, (0, 0, 1), melt=0.04) for side in (-1, 1)]
    body += [limb([(0, -0.10, z0 + 1.20), (0, -0.30, z0 + 1.42)], [0.22, 0.21], CLAY, stone, melt=0.08)] + put(head, (0, -0.36, z0 + 1.52), 0.80, (8, 0, 0))
    # The wings, folded down its back like a cloak with claws.
    for side in (-1, 1):
        body += [limb([(side * 0.18, 0.22, z0 + 1.14), (side * 0.48, 0.42, z0 + 1.52), (side * 0.60, 0.44, z0 + 1.70)], [0.095, 0.080, 0.065], CLAY, stone, melt=0.05), limb([(side * 0.60, 0.44, z0 + 1.70), (side * 0.68, 0.36, z0 + 1.92)], [0.050, 0.008], CLAY, stone, melt=0.03)]
        tips = [(0.88, 0.24, 0.16), (0.82, 0.52, 0.04), (0.56, 0.72, 0.02), (0.24, 0.80, 0.06)]
        for index, (x, y, z) in enumerate(tips):
            body.append(limb([(side * 0.59, 0.44, z0 + 1.66), (side * (x + 0.05), y + 0.03, z0 + 0.94), (side * x, y, z0 + z)], [0.048, 0.040, 0.014], CLAY, stone, melt=0.03))
            if index:
                (a, b, c), last = tips[index - 1], (x, y, z)
                body.append(limb([(side * 0.58, 0.45, z0 + 1.58), (side * ((a + x) / 2 + 0.03), (b + y) / 2, z0 + 0.92), (side * (a + x) / 2, (b + y) / 2, z0 + (c + z) / 2 + 0.20)], [(0.05, 0.022), (0.18, 0.024), (0.14, 0.020)], CLAY, stone, (side * (last[0] - a), last[1] - b, 0), melt=0.02))
    parts += [sculpted(body, 0.040, 4200, seed=20)] + [pole([(side * 0.17, -0.40, z0 + 1.78), (side * 0.34, -0.44, z0 + 1.90), (side * 0.38, -0.46, z0 + 2.12)], [0.075, 0.055, 0.007], "old_gold", 7, 2, 21 + side) for side in (-1, 1)] + [lathe([(0.0, -0.035), (0.042, 0.0), (0.0, 0.035)], "old_gold", 6, (side * 0.135, -0.71, z0 + 1.60), seed=24 + side) for side in (-1, 1)]
    parts += [screaming((0, -0.88, 0.72), 0.56, (0, 0, 0), "basalt", 30, 340, 0.8), *remains.candle((-0.78, -0.78, 1.28), 0.18, 0.044, 31), *remains.candle((-0.90, -0.62, 1.28), 0.11, 0.038, 33), *remains.candle((0.80, -0.80, 1.28), 0.13, 0.040, 35), *remains.claw((0.04, -0.84, 1.30), 0.20, (-86, 0, 24), 0.9, 37), remains.skull((0.70, -0.86, 0.30), 0.26, (-10, 0, 14), True, 240, seed=39), *remains.parchment((-0.60, -0.87, 0.80), FRONT, 0.24, 0.36, 40)]
    parts += running([(0.02, -0.965, 1.10, 0.36), (0.14, -0.965, 1.10, 0.24)], 44)
    stains = (Stain("blood", (0.05, -0.85, 1.28), (0.35, 0.25, 0.08)), Stain("blood", (0, -0.75, 2.62), (0.16, 0.2, 0.25)), Stain("soot", (-0.8, -0.7, 1.6), (0.2, 0.2, 0.35)))
    return Prop(parts, 2048, mud=0.35, moss=0.4, shade_reach=0.5, stains=stains)


def gold_idol() -> Prop:
    """Mammon as a fat wolf in gold, a coin the size of a shield on his belly, and what he costs around him."""
    gold = "old_gold"
    parts = [beam((-0.90, -0.11, 0.26), (0.90, -0.11, 0.26), 0.44, 1.32, "dis_brick", 10, cuts=1, rough=0.02), beam((-0.98, -0.11, 0.07), (0.98, -0.11, 0.07), 1.46, 0.15, "black_marble", 11, (0, 0, 1), cuts=1, rough=0.02), beam((-0.98, -0.11, 0.52), (0.98, -0.11, 0.52), 1.46, 0.14, "black_marble", 12, (0, 0, 1), cuts=1, rough=0.02)]
    z0 = 0.58
    body = [ball((0, 0.10, z0 + 0.56), (0.62, 0.52, 0.56), CLAY, gold), ball((0, 0.10, z0 + 1.02), (0.50, 0.38, 0.36), CLAY, gold, melt=0.10), limb([(-0.46, -0.10, z0 + 0.98), (0, -0.34, z0 + 0.90), (0.46, -0.10, z0 + 0.98)], [0.13, 0.15, 0.13], CLAY, gold, melt=0.09)]
    for side in (-1, 1):
        body += [limb([(side * 0.34, 0.12, z0 + 0.24), (side * 0.78, -0.16, z0 + 0.22), (side * 0.40, -0.46, z0 + 0.16), (-side * 0.04, -0.54, z0 + 0.13)], [0.26, 0.23, 0.155, 0.10], CLAY, gold, melt=0.05), limb([(side * 0.48, 0.10, z0 + 1.18), (side * 0.72, -0.10, z0 + 0.84), (side * 0.46, -0.46, z0 + 0.72)], [0.19, 0.16, 0.10], CLAY, gold, melt=0.05)]
        body += [limb([(side * 0.42, -0.50, z0 + 0.74 + lift), (side * 0.30, -0.60, z0 + 0.76 + lift * 1.5)], [0.050, 0.030], CLAY, gold, melt=0.03) for lift in (-0.09, 0.0, 0.09)] + [ball((-side * (0.12 + 0.06 * toe), -0.60, z0 + 0.10), (0.036, 0.05, 0.036), CLAY, gold, melt=0.01) for toe in range(3)]
    body += [limb([(0, 0.08, z0 + 1.24), (0, -0.02, z0 + 1.50)], [0.30, 0.25], CLAY, gold, melt=0.08), *put(hound_head(gold), (0, 0.02, z0 + 1.64), 0.98, (10, 0, 0))]
    parts += [sculpted(body, 0.045, 3300, seed=20), lathe([(0.0, -0.03), (0.34, -0.03), (0.36, 0.0), (0.35, 0.035), (0.31, 0.040), (0.285, 0.016), (0.0, 0.016)], "old_gold", 20, (0, -0.52, z0 + 0.66), turned((78, 0, 0)), 21), remains.skull((0, -0.60, z0 + 0.68), 0.30, (-12, 0, 0), False, 300, gold, 22)]
    parts += [lathe([(0.24, 0.0), (0.26, 0.10), (0.24, 0.12), (0.22, 0.02)], "old_gold", 14, (0, 0.10, z0 + 1.84), seed=23)] + spikes([((0.245 * np.cos(a), 0.10 + 0.245 * np.sin(a), z0 + 1.93), (0.275 * np.cos(a), 0.10 + 0.275 * np.sin(a), z0 + 2.14)) for a in np.linspace(0, 2 * np.pi, 8, endpoint=False)], 0.040, 24, "old_gold")
    parts += [lathe([(0.0, -0.030), (0.032, 0.0), (0.0, 0.030)], "blood_glass", 6, (side * 0.133, -0.240, z0 + 1.715), seed=34 + side) for side in (-1, 1)]
    # The offerings.
    parts += strewn([(-0.70, -0.58, 0.60), (-0.55, -0.70, 0.60), (0.66, -0.66, 0.60), (0.78, -0.50, 0.60), (0.16, -0.76, 0.60), (0.24, -0.72, 0.60)], 40)
    parts += [*remains.candle((-0.84, -0.66, 0.59), 0.20, 0.044, 50), *remains.candle((-0.72, -0.74, 0.59), 0.12, 0.038, 52), *remains.candle((0.86, -0.66, 0.59), 0.15, 0.042, 54), *remains.claw((0.52, -0.76, 0.64), 0.19, (-88, 0, -30), 1.0, 56), remains.skull((-0.52, -0.72, 0.70), 0.24, (-10, 0, 12), True, 230, seed=58), arm((0.44, -0.84, 0.10), (12, 0, -10), 0.56, 59, triangles=250, grip=1.4)]
    parts += running([(0.50, -0.835, 0.58, 0.30)], 60)
    return Prop(parts, 2048, mud=0.3, moss=0.0, shade_reach=0.45, stains=(Stain("blood", (0, -0.65, 1.95), (0.16, 0.25, 0.16)), Stain("blood", (0.5, -0.8, 0.5), (0.25, 0.15, 0.2))))


def soul_pillar() -> Prop:
    """A pillar of those who hold up the vault of Hell: their faces are all that is left outside the stone."""
    stone = "lime"
    parts = [beam((-1.14, 0, 0.17), (1.14, 0, 0.17), 2.30, 0.35, "basalt", 10, (0, 0, 1), cuts=2, rough=0.03), lathe([(1.04, 0.32), (1.02, 0.44), (0.90, 0.50), (0.0, 0.52)], "basalt", 18, seed=11, rough=0.02), lathe([(0.0, 3.08), (0.90, 3.10), (1.04, 3.18), (1.06, 3.28)], "basalt", 18, seed=12, rough=0.02), beam((-1.14, 0, 3.42), (1.14, 0, 3.42), 2.30, 0.33, "basalt", 13, (0, 0, 1), cuts=2, rough=0.03)]
    forms = [slab((0, 0, 1.80), (0.56, 0.56, 1.36), CLAY, stone, turned((0, 0, 20)), 0.10), slab((0, 0, 1.80), (0.56, 0.56, 1.36), CLAY, stone, turned((0, 0, 65)), 0.10, melt=0.05)]
    rng = np.random.default_rng(8)
    for row, z in enumerate((0.92, 1.58, 2.24, 2.84)):
        for index in range(5):
            a = np.radians(72 * index + 36 * (row % 2) + rng.uniform(-7, 7))
            size = rng.uniform(0.70, 0.84) if row < 3 else 0.62
            forms += put(face_of(stone), (0.66 * np.sin(a), -0.66 * np.cos(a), z + rng.uniform(-0.05, 0.05)), size, (rng.uniform(-14, 10), 0, float(np.degrees(a))))
    # Hands between them.
    for index in range(7):
        a = rng.uniform(0, 2 * np.pi)
        z = rng.uniform(0.8, 2.6)
        way = np.array((np.sin(a), -np.cos(a), 0.0))
        across = np.array((np.cos(a), np.sin(a), 0.0)) * rng.choice((-1, 1))
        forms += [limb([tuple(way * 0.72 + across * 0.32 + (0, 0, z)), tuple(way * 0.84 + across * 0.12 + (0, 0, z + 0.16)), tuple(way * 0.86 - across * 0.02 + (0, 0, z + 0.34))], [0.075, 0.058, 0.050], CLAY, stone, melt=0.05)] + [limb([tuple(way * 0.86 + across * (x - 0.02) + (0, 0, z + 0.36)), tuple(way * 0.85 + across * (x * 1.5 - 0.02) + (0, 0, z + 0.54))], [0.024, 0.014], CLAY, stone, melt=0.012) for x in (-0.05, 0.0, 0.05)]
    parts.append(sculpted(forms, 0.050, 5200, seed=20))
    parts += remains.chain([(-0.98, -0.52, 0.60), (-0.60, -0.96, 1.02), (0.0, -1.02, 0.80), (0.60, -0.96, 1.10), (1.0, -0.46, 0.70)], 0.16, 30) + [remains.skull((-0.86, -0.94, 0.48), 0.28, (-12, 0, -18), True, 250, seed=36), *remains.candle((0.82, -0.98, 0.34), 0.20, 0.046, 37), *remains.candle((0.96, -0.86, 0.34), 0.12, 0.040, 39), *remains.candle((-0.52, -1.04, 0.34), 0.10, 0.040, 41), *remains.parchment((0.0, -1.155, 0.19), FRONT, 0.34, 0.24, 43)]
    return Prop(parts, 2048, mud=0.35, moss=0.35, shade_reach=0.45, stains=(Stain("blood", (0.0, -0.8, 1.35), (0.18, 0.25, 0.3)), Stain("blood", (0.5, -0.6, 2.0), (0.16, 0.25, 0.3)), Stain("soot", (0.8, -0.8, 0.9), (0.25, 0.25, 0.4))))


def stone_hand() -> Prop:
    """The hand of something that was walled in under this place, and has got this far."""
    stone = "cave_stone"
    wrist = np.array((0.0, 0.05, 1.22))
    forms = [limb([(0.12, 0.10, 0.12), (0.05, 0.08, 0.60), tuple(wrist)], [(0.46, 0.40), (0.38, 0.33), (0.31, 0.25)], CLAY, stone), limb([tuple(wrist + (0, 0, -0.06)), tuple(wrist + (-0.02, 0, 0.32)), tuple(wrist + (-0.02, -0.02, 0.60))], [(0.33, 0.21), (0.44, 0.22), (0.45, 0.19)], CLAY, stone, melt=0.07)]
    fingers = (((-0.40, 0.0, 0.56), (-0.56, -0.06, 0.92), (-0.60, -0.26, 1.20), (-0.56, -0.52, 1.30), 0.120), ((-0.15, 0.0, 0.62), (-0.20, -0.04, 1.06), (-0.22, -0.22, 1.40), (-0.20, -0.52, 1.52), 0.130), ((0.13, 0.0, 0.62), (0.17, -0.06, 1.04), (0.20, -0.28, 1.36), (0.18, -0.58, 1.42), 0.126), ((0.36, 0.0, 0.54), (0.48, -0.08, 0.90), (0.54, -0.30, 1.14), (0.50, -0.54, 1.16), 0.110), ((0.34, -0.06, 0.18), (0.66, -0.22, 0.36), (0.80, -0.44, 0.62), (0.72, -0.64, 0.80), 0.130))
    for *line, thick in fingers:
        line = [tuple(wrist + point) for point in line]
        forms += [limb(line, [thick, thick * 0.94, thick * 0.82, thick * 0.60], CLAY, stone, melt=0.05)] + [ball(point, thick * 1.10, CLAY, stone, melt=0.03) for point in line[1:3]]
        end, before = np.array(line[3]), np.array(line[2])
        way = (end - before) / np.linalg.norm(end - before)
        forms.append(limb([tuple(end - way * 0.08 + (0, 0, 0.05)), tuple(end + way * 0.17 + (0, 0, -0.03))], [(thick * 0.62, thick * 0.34), (0.018, 0.012)], CLAY, "basalt", melt=0.01))
    # Sinews, and the crack that runs up it.
    forms += [limb([tuple(wrist + (x * 0.3, 0.22, -0.7)), tuple(wrist + (x * 0.6, 0.20, 0.0)), tuple(wrist + (x, 0.17, 0.56))], [0.045, 0.045, 0.035], CLAY, stone, melt=0.06) for x in (-0.36, -0.13, 0.12, 0.34)] + [limb([(-0.20, -0.32, 0.34), (-0.02, -0.34, 0.74), (-0.14, -0.27, 1.10), (0.06, -0.24, 1.52)], [0.030, 0.026, 0.024, 0.012], CLAY, "pit", cut=True, lined=True)]
    parts = [sculpted(forms, 0.050, 3400, seed=20)]
    rng = np.random.default_rng(9)
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 11, endpoint=False)):
        reach = rng.uniform(0.72, 1.12)
        size = rng.uniform(0.24, 0.40)
        parts.append(sculpted([slab((0, 0, 0), (size, size * 0.8, size * 0.62), CLAY, "hell_blocks" if index % 3 else stone, turned(rng.uniform(-30, 30, 3)), 0.03), slab((0.05, 0.04, 0.06), (size * 0.8, size * 0.9, size * 0.5), CLAY, stone, turned(rng.uniform(-40, 40, 3)), 0.03, melt=0.02)], 0.055, 110, (reach * np.cos(a), reach * np.sin(a), size * 0.36), seed=30 + index))
    parts += rubble([(1.20 * np.cos(a), 1.18 * np.sin(a), 0.07, 0.15) for a in np.linspace(0.3, 6.3, 9, endpoint=False)], 44, stone) + [ring((0.0, 0.07, 1.10), 0.40, 0.075, (0, 4, 0), "iron", 18, 50, 6), ring((-0.02, -0.40, 1.04), 0.11, 0.030, (80, 0, 90), "iron", 10, 51)]
    parts += remains.chain([(-0.02, -0.46, 0.94), (-0.20, -0.86, 0.60), (-0.46, -1.16, 0.22), (-0.80, -1.24, 0.08)], 0.20, 52) + [remains.skull((0.46, -1.10, 0.42), 0.28, (-14, 0, 16), True, 250, seed=58), arm((0.86, -0.78, 0.30), (38, 0, -30), 0.52, 59, triangles=250), *remains.candle((-0.34, -1.02, 0.44), 0.15, 0.042, 60)]
    return Prop(parts, 2048, mud=0.45, moss=0.35, shade_reach=0.5, stains=(Stain("blood", (0.0, -0.5, 2.7), (0.5, 0.35, 0.25)), Stain("blood", (0.85, -0.8, 0.4), (0.25, 0.2, 0.25))))


SHAPES = {
    "grim_blood_fountain": blood_fountain,
    "grim_bone_throne": bone_throne,
    "grim_broken_angel": broken_angel,
    "grim_cerberus": cerberus,
    "grim_demon_statue": demon_statue,
    "grim_gold_idol": gold_idol,
    "grim_soul_pillar": soul_pillar,
    "grim_stone_hand": stone_hand,
}
