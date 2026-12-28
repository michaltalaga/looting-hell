"""What stands anywhere in Hell: its braziers, cliffs, dripstone and walls."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Prop, Stain, lathe, pole, turned
from sculpted import sculpted
from timber import beam
from walls import FRONT
from woods import face_of

from infernal.bits import CLAY, arm, beast_paw, boulder, coal_bed, put, ring, rubble, screaming, spikes


def brazier() -> Prop:
    """An iron basket of coals on three clawed legs, faces round its rim."""
    parts = [lathe([(0.0, 0.70), (0.16, 0.73), (0.28, 0.82), (0.315, 0.94), (0.300, 0.96), (0.255, 0.86), (0.0, 0.84)], "black_iron", 12, seed=10, rough=0.02), coal_bed((0, 0, 0.85), 0.255, 0.12, 11)]
    for index, a in enumerate(np.radians((-90, 30, 150))):
        out = np.array((np.cos(a), np.sin(a), 0.0))
        parts += [pole([tuple(out * 0.255 + (0, 0, 0.03)), tuple(out * 0.17 + (0, 0, 0.34)), tuple(out * 0.19 + (0, 0, 0.60)), tuple(out * 0.285 + (0, 0, 0.86))], [0.022, 0.019, 0.021, 0.024], "iron", 5, 2, 12 + index), beast_paw(tuple(out * 0.245), float(np.degrees(a)) + 90, 0.085, 16 + index, "iron", 70), screaming(tuple(out * 0.300 + (0, 0, 0.865)), 0.165, (0, 0, float(np.degrees(a)) + 90), "black_iron", 20 + index, 170, 0.8)]
    parts += [ring((0, 0, 0.34), 0.165, 0.011, (0, 0, 0), "iron", 10, 24)] + spikes([((0.305 * np.cos(a), 0.305 * np.sin(a), 0.94), (0.335 * np.cos(a), 0.335 * np.sin(a), 1.07)) for a in np.linspace(0.26, 0.26 + 2 * np.pi, 12, endpoint=False)], 0.013, 26)
    return Prop(parts, 512, mud=0.25, moss=0.0, shade_reach=0.15, stains=(Stain("soot", (0, 0, 0.98), (0.33, 0.33, 0.06)),))


def cliff() -> Prop:
    """A crag of Hell's own rock, split into standing slabs; it has been climbed, and it remembers who did."""
    rng = np.random.default_rng(11)
    paint = "cave_stone"
    crags = [(-2.36, 0.15, 0.48, 0.86, 4.30, -4), (-1.62, -0.25, 0.58, 0.88, 3.20, 5), (-1.95, 0.55, 0.60, 0.70, 5.30, 2), (-0.72, 0.25, 0.62, 0.95, 3.72, -3), (0.10, -0.15, 0.56, 0.95, 2.70, 4), (0.42, 0.55, 0.62, 0.72, 3.60, -2), (1.18, 0.10, 0.60, 0.98, 4.10, 3), (1.86, 0.35, 0.54, 0.88, 5.10, -5), (2.26, -0.10, 0.40, 0.86, 3.30, 4)]
    forms = []
    for index, (x, y, wide, deep, tall, lean) in enumerate(crags):
        turn = turned((rng.uniform(-4, 4), lean, rng.uniform(-16, 16)))
        forms.append(slab((x, y, tall / 2 - 0.25), (wide, deep, tall / 2 + 0.05), CLAY, paint, turn, 0.05, melt=0.03 if index else 0.0))
        forms.append(slab((x + rng.uniform(-0.14, 0.14), y - 0.12, tall * 0.30), (wide * 1.10, deep * 1.06, tall * 0.30), CLAY, paint, turned((rng.uniform(-5, 5), -lean, rng.uniform(-20, 20))), 0.05, melt=0.04))
        forms.append(slab((x - lean * 0.09, y - deep * 0.95, tall * 1.02), (wide * 1.4, 0.50, 0.70), CLAY, paint, turned((38 + rng.uniform(-8, 8), lean * 4, 0)), 0.03, cut=True))
    # A face as tall as a man in the rock, and smaller ones where others gave up.
    forms += put(face_of(paint), (-0.68, -0.80, 1.86), 1.66, (-6, 0, -6)) + put(face_of(paint), (1.24, -0.96, 1.10), 0.90, (-10, 0, 10)) + put(face_of(paint), (-1.98, -1.10, 0.96), 0.80, (-8, 0, -12))
    parts = [sculpted(forms, 0.115, 3000, seed=10)]
    parts += [boulder((-2.22, -0.92, 0.22), (0.42, 0.38, 0.36), paint, 20, 90, 4), boulder((0.30, -1.16, 0.16), (0.36, 0.30, 0.28), paint, 21, 80, 4), boulder((2.12, -0.95, 0.24), (0.44, 0.36, 0.40), paint, 22, 90, 4), *rubble([(-1.20, -1.32, 0.08, 0.17), (0.92, -1.36, 0.07, 0.15), (1.70, -1.28, 0.09, 0.19), (-0.30, -1.34, 0.06, 0.13)], 23, paint)]
    # Iron rungs go up a third of the way.
    parts += [pole([(0.02, -1.06, 0.62 + 0.42 * index), (0.02, -1.24, 0.62 + 0.42 * index), (0.40, -1.24, 0.60 + 0.42 * index), (0.40, -1.06, 0.62 + 0.42 * index)], [0.024] * 4, "iron", 4, seed=30 + index) for index in range(4)]
    parts += [arm((0.30, -0.98, 2.40), (42, 6, 0), 0.62, 40, triangles=280, grip=1.6), remains.skull((-0.98, -1.12, 0.20), 0.29, (-14, 0, -10), True, 250, seed=41), *remains.chain([(1.92, -0.66, 3.90), (1.98, -0.80, 3.10), (1.90, -0.96, 2.30)], 0.17, 42), *remains.shackle((1.90, -0.98, 2.16), 0.10, 0.024, (90, 0, 20), 46), *remains.claw((1.90, -0.98, 2.02), 0.26, (170, 0, 10), 1.4, 48)]
    stains = (Stain("blood", (0.30, -1.0, 2.1), (0.3, 0.3, 0.6)), Stain("blood", (1.9, -0.95, 1.6), (0.25, 0.3, 0.6)))
    return Prop(parts, 2048, mud=0.35, moss=0.15, shade_reach=0.9, stains=stains)


def stalagmite() -> Prop:
    """Dripstone, grown over somebody who waited too long under it."""
    paint = "cave_stone"
    forms = [limb([(0.0, 0.02, -0.10), (0.02, 0.0, 0.50), (-0.02, 0.0, 1.30), (0.02, 0.0, 2.02), (0.0, 0.0, 2.44)], [0.330, 0.255, 0.170, 0.088, 0.020], CLAY, paint)]
    rng = np.random.default_rng(5)
    for index, (z, wide) in enumerate(((0.16, 0.36), (0.46, 0.30), (0.78, 0.255), (1.08, 0.215), (1.42, 0.175), (1.74, 0.130), (2.02, 0.095))):
        forms.append(ball((0.01 * (-1) ** index, 0.0, z), (wide, wide, 0.105), CLAY, paint, melt=0.05))
        forms += [limb([(wide * 0.92 * np.cos(a), wide * 0.92 * np.sin(a), z + 0.02), (wide * 0.98 * np.cos(a), wide * 0.98 * np.sin(a), z - rng.uniform(0.12, 0.24))], [0.034, 0.010], CLAY, paint, melt=0.03) for a in rng.uniform(0, 6.283, 4)]
    forms += put(face_of(paint), (0.0, -0.20, 1.14), 0.52, (-4, 0, 0)) + [limb([(0.17, -0.20, 0.62), (0.05, -0.31, 0.74), (-0.10, -0.30, 0.80)], [0.055, 0.045, 0.030], CLAY, paint, melt=0.05), limb([(-0.24, -0.06, 0.14), (-0.30, -0.08, 0.44), (-0.29, -0.08, 0.62)], [0.13, 0.075, 0.016], CLAY, paint, melt=0.05), limb([(0.27, 0.10, 0.10), (0.30, 0.12, 0.62), (0.30, 0.12, 0.92)], [0.13, 0.070, 0.014], CLAY, paint, melt=0.05)]
    parts = [sculpted(forms, 0.038, 1450, seed=10), remains.skull((0.20, -0.32, 0.10), 0.20, (-20, 0, 18), True, 200, seed=12), *remains.claw((-0.10, -0.32, 0.84), 0.16, (20, 0, 30), 0.4, 13), *remains.candle((-0.16, -0.36, 0.0), 0.10, 0.032, 16)]
    return Prop(parts, 512, mud=0.35, moss=0.15, shade_reach=0.25)


def wall() -> Prop:
    """A stretch of old wall, a skull in its niche, and somebody walled up in it."""
    parts = []
    for row in range(5):
        z, shift = 0.17 + row * 0.345, 0.0 if row % 2 else 0.33
        joints = [-2.0, *[x for x in np.arange(-2.0 + shift + (0.66 if not shift else 0), 1.9, 0.66)], 2.0]
        for index, (low, high) in enumerate(zip(joints, joints[1:])):
            if (row, index) == (2, 2):
                continue
            parts.append(beam((low + 0.008, 0, z), (high - 0.008, 0, z), 0.335, 0.44 + 0.02 * ((index + row) % 3), "hell_blocks", 10 + row * 8 + index, bend=0, cuts=1, rough=0.03))
    parts += [beam((-1.95, 0.03, 0.9), (1.95, 0.03, 0.9), 1.6, 0.30, "pit", 60, bend=0, rough=0, cuts=0)]
    parts += [beam((-2.0 + index * 0.81, 0, 1.87), (-2.0 + (index + 1) * 0.81 - 0.02 if index < 4 else 2.0, 0, 1.87 - 0.02 * (index % 2)), 0.60, 0.17, "cave_stone", 62 + index, (0, 0, 1), cuts=1, rough=0.05) for index in range(5)]
    # The niche where a stone is out, and what was put in it.
    parts += [remains.skull((-0.38, -0.10, 0.80), 0.27, (-4, 0, 6), True, 280, seed=70), *remains.candle((-0.18, -0.15, 0.70), 0.10, 0.032, 71), *remains.candle((-0.58, -0.14, 0.70), 0.07, 0.030, 73)]
    parts += [screaming((1.02, -0.15, 1.08), 0.56, (0, 0, 4), "dead_skin", 76, 380, 0.7), arm((1.42, -0.12, 0.88), (32, 0, -10), 0.44, 77, triangles=240, grip=0.8), *remains.claw((0.64, -0.24, 1.10), 0.20, (-20, 0, 10), 0.4, 78, "dead_skin", 1.5)]
    parts += [ring((-1.42, -0.27, 1.32), 0.085, 0.018, (90, 0, 0), "iron", 9, 82), *remains.chain([(-1.42, -0.28, 1.24), (-1.44, -0.28, 0.66)], 0.11, 83), *remains.shackle((-1.44, -0.28, 0.55), 0.070, 0.017, (90, 0, 0), 86), *remains.parchment((0.24, -0.24, 1.34), FRONT, 0.22, 0.34, 88), screaming((0.6, 0.15, 1.05), 0.50, (0, 0, 180), "cave_stone", 90, 280, 0.7)]
    return Prop(parts, 1024, mud=0.45, moss=0.35, shade_reach=0.4, stains=(Stain("blood", (1.02, -0.25, 0.72), (0.3, 0.15, 0.35)), Stain("blood", (-1.44, -0.25, 0.40), (0.2, 0.15, 0.3)), Stain("soot", (-0.18, -0.15, 0.95), (0.12, 0.2, 0.2))))


SHAPES = {
    "grim_brazier": brazier,
    "grim_cliff": cliff,
    "grim_stalagmite": stalagmite,
    "grim_wall": wall,
}
