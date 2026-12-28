"""What is left of the largest beasts of Hell, and those that are still hungry."""
import numpy as np

import remains
from forms import ball, cut_off, limb
from part import Prop, Stain, all_moved, lathe, pole, turned
from sculpted import sculpted
from timber import beam, wheel
from woods import face_of

from infernal.bits import CLAY, arm, boulder, coal_bed, flames, hound_head, put, ring
from infernal.fair import horned
from infernal.flesh import eye


def giant_skull() -> Prop:
    """The skull of something horned that a cart could drive into; people have lit candles in its eyes, so as not to be asked."""
    paint = "great_bone"
    head = [ball((0, 0.42, 1.14), (0.62, 0.56, 0.52), CLAY, paint), ball((0, 0.06, 1.10), (0.60, 0.44, 0.44), CLAY, paint, melt=0.12), limb([(0, -0.02, 1.02), (0, -0.44, 0.78), (0, -0.80, 0.60)], [(0.44, 0.34), (0.32, 0.26), (0.29, 0.19)], CLAY, paint, melt=0.12)]
    for side in (-1, 1):
        head += [limb([(side * 0.10, -0.34, 1.20), (side * 0.36, -0.28, 1.38), (side * 0.62, 0.04, 1.32)], [0.09, 0.125, 0.12], CLAY, paint, melt=0.07), limb([(side * 0.62, 0.16, 0.96), (side * 0.60, -0.16, 0.74), (side * 0.36, -0.48, 0.62)], [0.11, 0.115, 0.08], CLAY, paint, melt=0.06), ball((side * 0.40, -0.30, 1.06), (0.20, 0.30, 0.175), CLAY, "hollow", turned((0, side * 16, side * 24)), melt=0.03, cut=True, lined=True), ball((side * 0.105, -0.80, 0.80), (0.075, 0.20, 0.125), CLAY, "hollow", turned((24, 0, side * -8)), melt=0.02, cut=True, lined=True), ball((side * 0.64, 0.20, 0.78), (0.10, 0.22, 0.12), CLAY, "hollow", melt=0.03, cut=True, lined=True)]
        # The lower jaw, that it rests on.
        head += [limb([(side * 0.52, 0.40, 0.82), (side * 0.50, 0.34, 0.24), (side * 0.36, -0.30, 0.13), (side * 0.10, -0.80, 0.17)], [(0.085, 0.15), (0.10, 0.17), (0.095, 0.12), (0.10, 0.11)], CLAY, paint, melt=0.05)]
    head += [limb([(0.30, 0.0, 1.62), (0.16, -0.22, 1.48), (0.24, -0.36, 1.34)], [0.024, 0.028, 0.012], CLAY, "pit", cut=True, lined=True), cut_off((0, 0, 0.0), (0, 0, -1), 0.4, CLAY, paint)]
    parts = [sculpted(head, 0.045, 3000, seed=20)]
    for side in (-1, 1):
        parts += [pole([(side * 0.50, 0.40, 1.38), (side * 0.86, 0.42, 1.44), (side * 1.12, 0.30, 1.66), (side * 1.14, 0.10, 1.96), (side * 1.02, -0.02, 2.18)], [0.185, 0.165, 0.125, 0.075, 0.010], "goat_horn", 9, 3, 21 + side, 0.05)] + [ring((side * 0.60, 0.41, 1.40), 0.185, 0.030, (0, 78, 0), "iron", 12, 24 + side)]
        for index, share in enumerate(np.linspace(0.0, 1.0, 6)):
            x, y = side * (0.40 - 0.18 * share), -0.24 - 0.62 * share
            parts += [pole([(x, y, 0.60 - 0.06 * share), (x * 0.98, y - 0.01, 0.48 - 0.06 * share), (x * 0.95, y - 0.02, 0.40 - 0.09 * share - (0.10 if index == 4 else 0))], [0.062, 0.050, 0.012 if index >= 4 else 0.034], "goat_horn" if index == 2 else "bone", 5, seed=30 + index + 10 * (side > 0), rough=0.10)]
            if index not in (1, 4):
                parts += [pole([(side * (0.37 - 0.22 * share), y, 0.20), (side * (0.36 - 0.21 * share), y - 0.01, 0.36)], [0.052, 0.026], "bone", 5, seed=50 + index + 10 * (side > 0), rough=0.10)]
    parts += [*remains.candle((-0.42, -0.36, 0.94), 0.15, 0.040, 70), *remains.candle((-0.32, -0.40, 0.92), 0.09, 0.034, 72), *remains.candle((0.42, -0.36, 0.94), 0.12, 0.038, 74), *remains.chain([(0.84, 0.32, 1.52), (0.90, 0.0, 1.20), (0.84, -0.10, 0.76)], 0.13, 76), *remains.shackle((0.84, -0.10, 0.62), 0.085, 0.021, (90, 0, 20), 80), arm((-0.06, -0.66, 0.24), (70, 0, 12), 0.50, 82, triangles=250), remains.skull((-0.62, -0.74, 0.13), 0.26, (-14, 0, -18), True, 240, seed=83), beam((0.36, 0.04, 1.40), (0.62, -0.32, 2.10), 0.05, 0.05, "wood", 84, cuts=0, ends=("sawn", "broken"))]
    return Prop(parts, 1024, mud=0.45, moss=0.35, shade_reach=0.45, stains=(Stain("soot", (-0.38, -0.40, 1.20), (0.20, 0.25, 0.22)), Stain("soot", (0.40, -0.40, 1.18), (0.20, 0.25, 0.22)), Stain("blood", (0, -0.75, 0.25), (0.25, 0.25, 0.15))))


def ribcage() -> Prop:
    """The ribs of something that died crawling, high enough to walk under; what it had eaten hangs in them still."""
    paint = "great_bone"
    spine = lambda y: 2.02 + 0.14 * np.cos((y + 0.2) * 0.75) - 0.10 * max(0.0, y - 1.0)
    forms = [limb([(0.03 * np.sin(y * 2), y, spine(y)) for y in np.linspace(-2.1, 2.1, 9)], [0.115, 0.135, 0.15, 0.155, 0.155, 0.15, 0.14, 0.12, 0.085], CLAY, paint)]
    for index, y in enumerate(np.linspace(-1.95, 1.95, 12)):
        forms += [ball((0, y, spine(y)), (0.185, 0.115, 0.165), CLAY, paint, melt=0.04), limb([(0, y, spine(y) + 0.08), (0, y + 0.10, spine(y) + 0.24 - 0.004 * index)], [(0.055, 0.075), (0.024, 0.030)], CLAY, paint, melt=0.04)]
    parts = [sculpted(forms, 0.055, 2100, seed=20)]
    for index, y in enumerate(np.linspace(-1.72, 1.55, 6)):
        wide = (1.52, 1.76, 1.88, 1.86, 1.70, 1.42)[index]
        for side in (-1, 1):
            line = [(side * 0.10, y, spine(y) + 0.02), (side * wide * 0.52, y - 0.05, spine(y) + 0.07), (side * wide * 0.90, y - 0.14, 1.52), (side * wide, y - 0.24, 0.92), (side * wide * 0.94, y - 0.32, 0.36), (side * wide * 0.78, y - 0.38, -0.04)]
            thick = [0.105, 0.125, 0.135, 0.130, 0.110, 0.070]
            if (index, side) == (1, 1):
                line, thick = line[:4], [0.105, 0.125, 0.120, 0.030]
            if (index, side) == (4, -1):
                line, thick = line[:3], [0.105, 0.120, 0.035]
            parts.append(pole(line, thick, paint, 7, 2, 30 + index * 2 + (side > 0), 0.05))
    # The two that broke, on the ground.
    parts += [pole([(1.32, -1.95, 0.08), (1.56, -1.60, 0.12), (1.60, -1.20, 0.09)], [0.030, 0.125, 0.070], paint, 7, 2, 50), pole([(-1.66, 0.30, 0.09), (-1.52, 0.74, 0.13), (-1.24, 1.10, 0.08)], [0.030, 0.120, 0.065], paint, 7, 2, 51)]
    # Dried meat along its back, and hide that flaps between two of its ribs.
    parts += [sculpted([limb([(side * 0.16, y0, spine(y0) + 0.02), (side * 0.30, y0 + 0.22, spine(y0) - 0.02), (side * 0.20, y0 + 0.46, spine(y0) + 0.01)], [0.07, 0.10, 0.05], CLAY, "flesh"), limb([(side * 0.30, y0 + 0.20, spine(y0) - 0.04), (side * 0.36, y0 + 0.22, spine(y0) - 0.34)], [0.055, 0.016], CLAY, "flesh", melt=0.03)], 0.040, 170, seed=54 + index) for index, (side, y0) in enumerate(((1, -1.30), (-1, -0.60), (1, 0.25), (-1, 0.95)))]
    parts += [remains.rag(((-0.60, -1.06, 2.12), (-0.62, -0.42, 2.14)), 1.05, "hide", 60, 7, 7, 0.10, ragged=0.7, fold=0.05), remains.rag(((0.98, 0.28, 2.00), (0.94, 0.86, 1.98)), 0.80, "hide", 61, 6, 6, 0.08, ragged=0.8, fold=0.04)]
    # What it had swallowed.
    parts += remains.rope([(0.20, -0.42, 2.02), (0.22, -0.43, 1.62)], 0.020, 6, 70), remains.skull((0.22, -0.46, 1.46), 0.29, (-4, 0, -8), True, 270, seed=71), *remains.ribs((0.22, -0.40, 1.14), 0.46, (0, 0, -8), 5, 72)
    parts += [*remains.chain([(-0.30, 0.62, 2.04), (-0.30, 0.62, 1.52)], 0.12, 76), *remains.shackle((-0.30, 0.62, 1.42), 0.08, 0.020, (90, 0, 30), 80), *remains.claw((-0.30, 0.62, 1.32), 0.22, (178, 0, 20), 1.0, 82), remains.skull((0.62, -1.50, 0.13), 0.26, (-16, 0, 20), True, 240, seed=84), *remains.candle((-1.22, -1.86, 0.02), 0.16, 0.042, 85), *remains.candle((-1.08, -1.94, 0.02), 0.10, 0.036, 87)]
    return Prop(parts, 2048, mud=0.55, moss=0.35, shade_reach=0.5, stains=(Stain("blood", (0, 0, 1.95), (0.45, 1.8, 0.16)), Stain("blood", (0.2, -0.4, 0.9), (0.3, 0.3, 0.5))))


def skull_heap() -> Prop:
    """Skulls stacked like cannonballs, the one with horns on top because it asked."""
    rng = np.random.default_rng(41)
    parts = [sculpted([ball((0, 0, 0.0), (0.58, 0.58, 0.30), CLAY, "soil"), ball((0, 0, 0.36), (0.32, 0.32, 0.30), CLAY, "soil", melt=0.10), cut_off((0, 0, 0), (0, 0, -1), 0.5, CLAY, "soil")], 0.06, 220, seed=10)]
    seed = 20
    for count, reach, z, size in ((9, 0.545, 0.155, 0.345), (6, 0.355, 0.42, 0.335), (3, 0.175, 0.66, 0.325)):
        for index in range(count):
            a = 2 * np.pi * index / count + (0.3 if count == 6 else 0.0) - np.pi / 2
            parts.append(remains.skull((reach * np.cos(a), reach * np.sin(a), z), size * rng.uniform(0.94, 1.05), (rng.uniform(-16, 6), rng.uniform(-14, 14), float(np.degrees(a)) + 90 + rng.uniform(-22, 22)), bool(rng.uniform() < 0.7), 260, "old_bone" if index % 3 == 1 else "bone", seed))
            seed += 1
    parts += all_moved(horned((0, 0, 0), 0.34, 60), (0, -0.02, 0.90), turned((-4, 0, 6)))
    parts += [*remains.candle((0.30, -0.60, 0.02), 0.12, 0.036, 64), *remains.candle((0.40, -0.56, 0.02), 0.07, 0.032, 66), *remains.claw((-0.42, -0.62, 0.05), 0.18, (-76, 0, -20), 0.9, 68), remains.bone((-0.66, 0.10, 0.05), (-0.52, -0.40, 0.05), 0.032, 70), *remains.candle((0.02, -0.14, 0.86), 0.05, 0.030, 71)]
    return Prop(parts, 1024, mud=0.35, moss=0.25, shade_reach=0.25, stains=(Stain("blood", (-0.1, -0.35, 0.65), (0.2, 0.25, 0.25)),))


def hellmouth() -> Prop:
    """The mouth of Hell as the old painters had it: a beast's head out of the ground, its jaws a gate, and nobody holds it open."""
    skin = "hellhide"
    head = [ball((0, 0.66, 2.05), (2.05, 1.50, 2.05), CLAY, skin), ball((0, -0.22, 2.75), (1.80, 1.42, 1.25), CLAY, skin, melt=0.35), ball((0, -0.55, 0.42), (1.92, 1.40, 0.62), CLAY, skin, melt=0.25)]
    head += [ball((0, -1.10, 1.62), (1.34, 2.05, 1.12), CLAY, "gore", melt=0.10, cut=True, lined=True)]
    # The lips, the snout over them, and folds drawn back from them.
    head += [limb([(1.44 * np.cos(a), -1.36 - 0.26 * np.sin(a), 1.62 + 1.22 * np.sin(a)) for a in np.linspace(0.05, np.pi - 0.05, 8)], [0.24, 0.27, 0.29, 0.32, 0.32, 0.29, 0.27, 0.24], CLAY, skin, melt=0.12), limb([(1.46 * np.cos(a), -1.40 + 0.18 * np.sin(a), 1.44 + 1.04 * np.sin(a)) for a in np.linspace(0.05, -np.pi - 0.05, 8)], [0.24, 0.26, 0.27, 0.27, 0.27, 0.27, 0.26, 0.24], CLAY, skin, melt=0.12)]
    head += [ball((0, -1.62, 3.10), (0.62, 0.40, 0.36), CLAY, skin, melt=0.18)]
    for side in (-1, 1):
        head += [ball((side * 0.25, -1.95, 3.10), (0.135, 0.16, 0.095), CLAY, "hollow", turned((0, side * 24, 0)), melt=0.04, cut=True, lined=True), limb([(side * 0.22, -1.62, 3.42), (side * 0.80, -1.44, 3.82), (side * 1.52, -0.72, 3.66)], [0.20, 0.30, 0.22], CLAY, skin, melt=0.14), ball((side * 0.90, -1.28, 3.40), (0.30, 0.22, 0.22), CLAY, "hollow", melt=0.05, cut=True, lined=True)]
        head += [limb([(side * (1.62 + 0.10 * index), -1.00 + 0.32 * index, 2.80 - 0.05 * index), (side * (1.86 + 0.08 * index), -1.02 + 0.32 * index, 1.70), (side * (1.70 + 0.08 * index), -1.02 + 0.32 * index, 0.66)], [0.10, 0.15, 0.10], CLAY, skin, melt=0.12) for index in range(3)]
        # The cheek closes the head beside the lips, or its fire is seen from outside.
        head += [limb([(side * 1.50, -1.30, 1.58), (side * 1.64, -0.72, 1.62), (side * 1.76, -0.05, 1.70)], [(0.90, 0.13), (1.10, 0.15), (1.20, 0.18)], CLAY, skin, (0, 0, 1), melt=0.10)]
        head += [limb([(side * 1.70, 0.24, 2.96), (side * 2.12, 0.40, 3.30), (side * 2.34, 0.62, 3.42)], [(0.36, 0.13), (0.24, 0.09), (0.03, 0.02)], CLAY, skin, (0, 0, 1), melt=0.10)]
    # Spines along its crown.
    head += [limb([(0.06 * (-1) ** index, -0.70 + 0.44 * index, 3.86 + 0.06 * index - 0.045 * index ** 2), (0, -0.52 + 0.46 * index, 4.34 + 0.05 * index - 0.06 * index ** 2)], [(0.16, 0.20), (0.02, 0.03)], CLAY, skin, melt=0.10) for index in range(4)] + [cut_off((0, 0, -0.03), (0, 0, -1), 1.2, CLAY, skin)]
    parts = [sculpted(head, 0.090, 5200, seed=20)]
    parts += [part for side in (-1, 1) for part in eye((side * 0.90, -1.24, 3.40), 0.265, (6, 0, side * 14), 24 + side * 3, "sulphur")] + [pole([(side * 0.92, -0.72, 3.84), (side * 1.36, -0.60, 4.02), (side * 1.60, -0.72, 4.52)], [0.26, 0.19, 0.012], "goat_horn", 9, 3, 30 + side) for side in (-1, 1)]
    rng = np.random.default_rng(13)
    for index, a in enumerate(np.linspace(0.12, np.pi - 0.12, 11)):
        long = (0.95 if index in (2, 8) else 0.52) * rng.uniform(0.88, 1.1)
        root = np.array((1.28 * np.cos(a), -1.42 - 0.24 * np.sin(a), 1.62 + 1.04 * np.sin(a)))
        parts.append(pole([tuple(root + (0, 0, 0.08)), tuple(root + (-0.05 * np.cos(a), -0.05, -long * 0.5)), tuple(root + (-0.12 * np.cos(a), 0.02, -long))], [0.150, 0.110, 0.010], "great_bone", 7, 2, 40 + index, 0.06))
    for index, a in enumerate(np.linspace(0.16, np.pi - 0.16, 10)):
        if index == 4:
            continue
        long = (0.72 if index in (1, 8) else 0.40) * rng.uniform(0.85, 1.1)
        root = np.array((1.26 * np.cos(a), -1.44 - 0.12 * np.sin(a), 1.40 - 0.90 * np.sin(a)))
        parts.append(pole([tuple(root - (0, 0, 0.08)), tuple(root + (-0.06 * np.cos(a), -0.05, long * 0.5)), tuple(root + (-0.10 * np.cos(a), 0.02, long))], [0.135, 0.100, 0.010], "great_bone", 7, 2, 60 + index, 0.06))
    # The throat: a tongue like a road, and what is at the end of it.
    parts += [sculpted([limb([(0, 0.42, 0.78), (0.05, -0.50, 0.92), (0.0, -1.30, 0.74), (-0.12, -1.86, 0.40), (-0.16, -2.12, 0.12)], [(0.72, 0.16), (0.70, 0.16), (0.58, 0.13), (0.40, 0.10), (0.14, 0.05)], CLAY, "flesh"), limb([(0.02, 0.30, 0.98), (0.05, -0.50, 1.10), (0.0, -1.30, 0.90), (-0.12, -1.80, 0.54)], [0.05, 0.055, 0.045, 0.03], CLAY, "flesh", cut=True)], 0.070, 560, seed=80)]
    parts += [coal_bed((0, 0.44, 0.92), 0.92, 0.42, 82, 1.1), *flames((-0.36, 0.30, 1.10), 1.30, 84, 4, 0.55), *flames((0.42, 0.36, 1.10), 1.10, 90, 4, 0.50)]
    # Who is on the way in.
    parts += [arm((-0.44, -0.62, 1.00), (8, 0, 14), 0.74, 100, "charred", 260), arm((0.42, -0.74, 0.98), (-14, 0, -20), 0.66, 101, "charred", 260, 1.2), remains.skull((0.30, -1.36, 1.02), 0.30, (-18, 0, 12), True, 260, seed=102), *remains.ribs((-0.24, -1.28, 1.00), 0.48, (-70, 0, 20), 5, 103), arm((-0.98, -1.70, 0.44), (30, 0, 16), 0.62, 108, triangles=260), remains.skull((1.10, -2.02, 0.15), 0.29, (-14, 0, 20), True, 250, seed=109), *remains.chain([(1.52, -1.30, 1.90), (1.74, -1.56, 1.10), (1.62, -1.92, 0.30), (1.30, -2.10, 0.08)], 0.24, 110)]
    parts += [pole([(x, -1.66, 2.62), (x + 0.02, -1.72, 2.20), (x, -1.68, 1.86 - 0.1 * index)], [0.040, 0.022, 0.034], "slime", 5, 1, 118 + index) for index, x in enumerate((-0.52, 0.16, 0.74))]
    stains = (Stain("soot", (0, -1.5, 2.9), (1.0, 0.5, 0.45)), Stain("blood", (0, -1.75, 0.45), (1.1, 0.5, 0.35)))
    return Prop(parts, 2048, mud=0.35, moss=0.0, shade_reach=0.9, stains=stains)


def demon_oven() -> Prop:
    """A bread oven built like the head of a fat devil; what goes into its mouth is counted, what comes out is weighed."""
    clay = "cob"
    head = [ball((0, 0.10, 1.02), (1.62, 1.52, 1.12), CLAY, clay), ball((0, 0.14, 1.42), (1.26, 1.20, 0.90), CLAY, clay, melt=0.20), ball((0, -0.50, 0.66), (1.40, 1.04, 0.66), CLAY, clay, melt=0.22), cut_off((0, 0, 0.0), (0, 0, -1), 0.8, CLAY, clay)]
    head += [ball((0, -1.18, 0.62), (0.68, 0.98, 0.44), CLAY, "charred", melt=0.06, cut=True, lined=True)]
    head += [limb([(0.76 * np.cos(a), -1.40 - 0.10 * np.sin(a), 0.60 + 0.54 * np.sin(a)) for a in np.linspace(0, np.pi, 7)], [0.12, 0.15, 0.17, 0.18, 0.17, 0.15, 0.12], CLAY, clay, melt=0.08), limb([(-0.80, -1.38, 0.20), (0, -1.52, 0.14), (0.80, -1.38, 0.20)], [0.13, 0.15, 0.13], CLAY, clay, melt=0.08)]
    head += [limb([(0, -1.18, 1.62), (0, -1.50, 1.36), (0, -1.46, 1.26)], [0.12, 0.20, 0.15], CLAY, clay, melt=0.08), *[ball((side * 0.17, -1.52, 1.30), (0.10, 0.12, 0.09), CLAY, clay, melt=0.05) for side in (-1, 1)]]
    for side in (-1, 1):
        head += [limb([(side * 0.08, -1.18, 1.68), (side * 0.44, -1.14, 1.90), (side * 0.90, -0.80, 1.84)], [0.10, 0.145, 0.10], CLAY, clay, melt=0.08), ball((side * 0.46, -1.18, 1.62), (0.215, 0.20, 0.125), CLAY, "hollow", turned((0, side * -16, 0)), melt=0.03, cut=True, lined=True), ball((side * 0.98, -0.92, 1.12), (0.36, 0.32, 0.32), CLAY, clay, melt=0.14), limb([(side * 1.40, -0.10, 1.40), (side * 1.62, 0.0, 1.62), (side * 1.70, 0.08, 1.84)], [(0.20, 0.09), (0.14, 0.06), (0.02, 0.015)], CLAY, clay, (0, 1, 0), melt=0.06)]
    parts = [sculpted(head, 0.065, 3900, seed=20)]
    parts += [lathe([(0.0, -0.05), (0.085, 0.0), (0.0, 0.05)], "ember", 8, (side * 0.46, -1.16, 1.61), seed=22 + side) for side in (-1, 1)] + [pole([(side * 0.72, -0.44, 2.10), (side * 0.98, -0.50, 2.28), (side * 1.02, -0.62, 2.62)], [0.155, 0.110, 0.010], "goat_horn", 8, 3, 25 + side) for side in (-1, 1)]
    # The chimney, its crown of bricks, and the hearth behind the teeth.
    parts += [lathe([(0.40, 2.04), (0.33, 2.24), (0.31, 2.62), (0.42, 2.74), (0.42, 2.92), (0.30, 2.96), (0.24, 2.70), (0.0, 2.66)], "dis_round", 14, (0, 0.30, 0), seed=30, rough=0.03), coal_bed((0, -0.62, 0.30), 0.52, 0.20, 31, 1.1)]
    parts += [pole([(x, -1.50, 1.06 - 0.36 * abs(x) ** 2), (x * 0.98, -1.53, 0.88 - 0.36 * abs(x) ** 2)], [0.058, 0.008], "bone", 5, seed=33 + index) for index, x in enumerate((-0.56, -0.38, -0.19, 0.0, 0.19, 0.38, 0.56))] + [pole([(x, -1.50, 0.22), (x, -1.52, 0.38)], [0.052, 0.008], "bone", 5, seed=41 + index) for index, x in enumerate((-0.52, -0.30, 0.32, 0.54))]
    # Loaves with faces, the peel, and the next batch.
    parts += [sculpted([ball((0, 0, 0), (0.19, 0.15, 0.11), CLAY, "hide"), *put(face_of("hide"), (0, -0.05, 0.05), 0.24, (-60, 0, 0))], 0.022, 230, at, turned((0, 0, turn)), seed=50 + index) for index, (at, turn) in enumerate((((-1.02, -1.40, 0.11), -14), ((-0.76, -1.52, 0.11), 20), ((-0.90, -1.44, 0.28), 4)))]
    parts += [pole([(1.02, -1.52, 0.06), (1.34, -1.02, 1.70)], [0.030, 0.026], "wood", 6, seed=56), beam((1.31, -1.075, 1.62), (1.43, -0.90, 2.10), 0.36, 0.035, "charred", 57, (0, -1, 0.1), cuts=0), remains.skull((0.66, -1.58, 0.13), 0.26, (-12, 0, 16), True, 240, "charred", 58), arm((0.26, -1.30, 0.32), (50, 0, -14), 0.46, 59, "charred", 230), *remains.parchment((1.32, -0.92, 0.78), (0.72, -0.66, 0.0), 0.22, 0.34, 60)]
    stains = (Stain("soot", (0, -1.40, 1.12), (0.65, 0.30, 0.30)), Stain("soot", (0, 0.30, 2.8), (0.5, 0.5, 0.35)), Stain("soot", (0, -1.4, 0.4), (0.9, 0.35, 0.3)), Stain("blood", (-0.9, -1.45, 0.1), (0.35, 0.25, 0.2)))
    return Prop(parts, 2048, mud=0.35, moss=0.0, shade_reach=0.6, stains=stains)


def dragon_cannon() -> Prop:
    """A bombard cast as a dragon; it is fed at the back and is sick at the front."""
    paint = "old_bronze"
    tilt = turned((-5, 0, 0))
    barrel = [limb([(0, 1.28, 0.0), (0, 0.60, 0.0), (0, -0.20, 0.0), (0, -0.72, 0.02)], [0.44, 0.44, 0.36, 0.32], CLAY, paint), ball((0, 1.62, 0), (0.15, 0.18, 0.15), CLAY, paint, melt=0.06), *[limb([(0.0 + r * np.cos(a), y, r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 13)], [0.055] * 13, CLAY, paint, melt=0.02) for y, r in ((1.18, 0.44), (0.52, 0.42), (-0.14, 0.355))]]
    # The dragon: a hound's jaws, a snake's neck, and the bore where its tongue should be.
    barrel += put(hound_head(paint), (0, -1.02, 0.12), 1.02, (0, 0, 0)) + [ball((0, -1.20, -0.02), (0.17, 0.90, 0.15), CLAY, "pit", cut=True, lined=True)]
    barrel += [limb([(0, y, 0.40 - 0.03 * index), (0, y + 0.16, 0.62 - 0.05 * index)], [(0.045, 0.11), (0.012, 0.03)], CLAY, paint, melt=0.04) for index, y in enumerate((-0.66, -0.36, -0.06, 0.24))]
    parts = [sculpted(barrel, 0.045, 3300, (0, 0.02, 1.08), tilt, seed=20)]
    parts += [pole([(side * 0.16, -0.92, 1.44), (side * 0.36, -0.66, 1.60), (side * 0.40, -0.38, 1.74)], [0.075, 0.055, 0.008], "goat_horn", 7, 2, 21 + side) for side in (-1, 1)] + [lathe([(0.0, -0.035), (0.045, 0.0), (0.0, 0.035)], "blood_glass", 6, (side * 0.155, -1.29, 1.32), seed=24 + side) for side in (-1, 1)]
    # The carriage.
    parts += [beam((side * 0.50, -0.66, 0.80), (side * 0.46, 1.66, 0.28), 0.40, 0.15, "dark_wood", 30 + side, (side, 0, 0), cuts=2) for side in (-1, 1)] + [beam((-0.52, y, z), (0.52, y, z), 0.22, 0.20, "dark_wood", 33 + index, (0, 0, 1), cuts=0) for index, (y, z) in enumerate(((-0.52, 0.62), (0.70, 0.46), (1.50, 0.22)))] + [pole([(-1.06, 0.06, 0.62), (1.06, 0.06, 0.62)], [0.065, 0.065], "iron", 7, seed=36)]
    parts += wheel((-0.84, 0.06, 0.62), 0.62, (1, 0, 0), 8, 0.13, 40, lost=()) + wheel((0.84, 0.06, 0.62), 0.62, (1, 0, 0), 8, 0.13, 60, broken=(5,))
    parts += [beam((side * 0.53, 0.02 + dy, 0.72), (side * 0.53, 0.02 + dy, 1.20), 0.09, 0.03, "iron", 80 + index + 3 * (side > 0), (side, 0, 0), cuts=0) for side in (-1, 1) for index, dy in enumerate((-0.14, 0.14))]
    # Its shot, its match and its last gunner.
    parts += [remains.skull((x, y, z), 0.28, (-8, 0, turn), False, 230, "bone" if index % 2 else "old_bone", 90 + index) for index, (x, y, z, turn) in enumerate(((0.60, -1.12, 0.13, 10), (0.86, -1.02, 0.13, -20), (0.74, -1.08, 0.33, 4)))]
    parts += [boulder((-0.72, -1.10, 0.16), (0.17, 0.17, 0.17), "iron", 95, 110, 1), boulder((-0.94, -0.90, 0.16), (0.165, 0.165, 0.165), "iron", 96, 110, 1), arm((-0.24, 1.36, 0.92), (28, 24, 160), 0.52, 97, "charred", 240), remains.rope([(0.06, 1.18, 1.60), (0.22, 1.36, 1.44), (0.36, 1.52, 0.92), (0.44, 1.60, 0.44)], 0.018, 5, 98), lathe([(0.0, 0.0), (0.024, 0.02), (0.0, 0.05)], "ember", 6, (0.06, 1.17, 1.60), seed=99), *remains.chain([(-0.54, -0.60, 0.72), (-0.30, -0.80, 0.36), (0.30, -0.80, 0.36), (0.54, -0.60, 0.72)], 0.12, 100)]
    stains = (Stain("soot", (0, -1.62, 1.30), (0.40, 0.40, 0.35)), Stain("blood", (-0.2, 1.4, 1.0), (0.3, 0.3, 0.3)))
    return Prop(parts, 2048, mud=0.4, moss=0.0, shade_reach=0.4, stains=stains)


SHAPES = {
    "grim_demon_oven": demon_oven,
    "grim_dragon_cannon": dragon_cannon,
    "grim_giant_skull": giant_skull,
    "grim_hellmouth": hellmouth,
    "grim_ribcage": ribcage,
    "grim_skull_heap": skull_heap,
}
