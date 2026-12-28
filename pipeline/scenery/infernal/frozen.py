"""Cocytus, the frozen lake at the bottom of Hell, and those who were in it when it froze."""
import numpy as np

import remains
from forms import ball, cut_off, limb, slab
from part import Part, Prop, Stain, all_moved, moved, panel, pole, turned
from sculpted import sculpted
from timber import beam, boards
from walls import FRONT, facing
from woods import face_of, grown, noose, roots

from infernal.bits import CLAY, arm, bones, crystal, drift, noble_face, put, screaming, spikes
from infernal.boats import frame, gunwale, hull


def icicles(places: list[tuple[float, float, float, float]], seed: int, thick: float = 0.035) -> list[Part]:
    """Ice hanging from an edge: where each begins and how long it is."""
    return [pole([(x, y, z + 0.02), (x + 0.004, y, z - long * 0.5), (x, y, z - long)], [thick, thick * 0.6, thick * 0.08], "ice", 5, seed=seed + index, rough=0.12) for index, (x, y, z, long) in enumerate(places)]


def in_ice(at: tuple[float, float, float], turn: tuple[float, float, float], size: float, seed: int, shouts: bool = True) -> Part:
    """A face just under the ice, pressed against it from within."""
    face = put(face_of("dead_skin") if shouts else noble_face("dead_skin"), (0, 0, 0), 1.0)
    return sculpted([*face, ball((0, 0.20, 0), (0.62, 0.30, 0.72), CLAY, "ice", melt=0.05)], 0.05, 420, at, turned(turn), size, seed)


def slab_of_ice(at: tuple[float, float, float], wide: float, tall: float, thick: float, turn: tuple[float, float, float], seed: int) -> Part:
    """A piece of the lake's ice on end, broken off at its top."""
    rng = np.random.default_rng(seed)
    tops = tall * rng.uniform(0.62, 1.0, 5) * (1, 1, 1.05, 1, 1)
    outline = [(-wide / 2, -0.25 * tall), (wide / 2 * rng.uniform(0.8, 1), -0.25 * tall), *[(x + rng.uniform(-0.05, 0.05) * wide, top) for x, top in zip(np.linspace(wide / 2, -wide / 2, 5), tops)]]
    return moved(panel(outline, thick, "ice", (0, 0, 0), facing(FRONT), seed, 0.02), at, turned(turn))


def ice_spikes() -> Prop:
    """Ice that came up through somebody."""
    shards = (((0, 0.10, -0.1), 0.34, 2.60, (-4, 4, 0)), ((-0.44, 0.0, -0.1), 0.25, 1.82, (3, -16, 0)), ((0.44, -0.05, -0.1), 0.25, 1.62, (6, 18, 0)), ((0.05, -0.42, -0.1), 0.19, 1.10, (22, 2, 0)), ((-0.33, 0.45, -0.1), 0.21, 1.30, (-18, -10, 0)), ((0.40, 0.42, -0.1), 0.18, 0.95, (-20, 20, 0)), ((-0.40, -0.38, -0.1), 0.13, 0.78, (24, -20, 0)), ((0.44, -0.40, -0.1), 0.12, 0.62, (28, 26, 0)), ((-0.62, 0.22, -0.1), 0.12, 0.70, (-8, -30, 0)), ((0.20, 0.52, -0.1), 0.12, 0.66, (-30, 8, 0)))
    parts = [crystal(at, radius, tall, "ice", lean, 6, 0.24, 10 + index) for index, (at, radius, tall, lean) in enumerate(shards)] + [drift([(0, 0, 0.72, 0.64, 0.19), (-0.40, -0.30, 0.42, 0.40, 0.16), (0.44, 0.28, 0.42, 0.40, 0.17)], "snow", 30, 260, 0.10)]
    # He hangs where it found him.
    parts += remains.ribs((0.02, -0.12, 1.46), 0.52, (16, 4, 8), 6, 32, "old_bone") + [remains.skull((-0.05, -0.30, 1.90), 0.29, (26, 8, 12), True, 280, seed=33), *bones([((0.18, -0.14, 1.66), (0.42, -0.30, 1.40)), ((0.42, -0.30, 1.40), (0.36, -0.48, 1.16)), ((-0.16, -0.12, 1.66), (-0.38, -0.32, 1.46))], 0.024, 34), *remains.claw((0.36, -0.50, 1.14), 0.17, (178, 0, 10), 0.5, 38), remains.rag(((-0.20, -0.26, 1.42), (0.20, -0.24, 1.40)), 0.50, "sacking", 40, 6, 5, 0.04, ragged=0.7), arm((-0.52, -0.56, 0.02), (20, -18, 20), 0.40, 42, grip=1.4)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0, 0.0, 1.35), (0.26, 0.26, 0.55)),))


def ice_boulder() -> Prop:
    """A lump of the lake with a man in it, and a hand that got out."""
    block = [ball((0, 0, 0.42), (0.84, 0.70, 0.84), CLAY, "ice"), ball((-0.40, 0.12, 0.62), (0.44, 0.46, 0.52), CLAY, "ice", melt=0.06), ball((0.42, -0.06, 0.40), (0.44, 0.50, 0.58), CLAY, "ice", melt=0.06)]
    # Split off along flat faces all round.
    for turn, up, out in ((-90, 6, 0.52), (-38, 20, 0.62), (-142, 12, 0.66), (8, 10, 0.70), (55, 26, 0.62), (100, 8, 0.56), (150, 28, 0.66), (200, 4, 0.76), (-70, 58, 0.72), (60, 66, 0.66), (190, 60, 0.70)):
        a, b = np.radians(turn), np.radians(up)
        way = np.array((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)))
        block.append(cut_off(tuple(np.array((0, 0, 0.42)) + way * out), tuple(way), 1.5, CLAY, "ice"))
    parts = [sculpted(block, 0.050, 520, seed=10), moved(drift([(0, 0, 0.36, 0.32, 0.10), (-0.22, 0.12, 0.26, 0.24, 0.10), (0.20, -0.02, 0.22, 0.24, 0.07)], "snow", 11, 130, 0.06), (0.02, 0.08, 1.08)), in_ice((-0.16, -0.50, 0.70), (-6, 8, -10), 0.42, 12), arm((0.32, -0.40, 0.76), (42, 16, 18), 0.52, 14, triangles=280, grip=0.5), arm((-0.52, -0.44, 0.40), (76, -10, -20), 0.26, 15, triangles=160, grip=0.3)]
    parts += [crystal(at, radius, tall, "ice", lean, 5, 0.4, 20 + index) for index, (at, radius, tall, lean) in enumerate((((0.58, 0.22, 0.05), 0.15, 0.80, (-12, 24, 0)), ((-0.62, 0.18, 0.05), 0.13, 0.62, (-10, -28, 0)), ((0.10, 0.50, 0.05), 0.15, 0.95, (-20, 4, 0)), ((0.60, -0.38, 0.02), 0.09, 0.40, (24, 24, 0))))]
    parts += [drift([(0, 0, 0.80, 0.74, 0.16), (-0.42, -0.34, 0.40, 0.36, 0.14), (0.44, 0.30, 0.42, 0.40, 0.14)], "snow", 30, 220, 0.10), remains.skull((-0.58, -0.56, 0.16), 0.23, (-14, 12, -20), False, 180, "old_bone", 32)] + remains.chain([(0.50, -0.74, 0.92), (0.56, -0.74, 0.55), (0.52, -0.66, 0.12)], 0.075, 34) + remains.shackle((0.46, -0.68, 1.00), 0.060, 0.015, (40, 14, 0), 36)
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.35)


def snow_drift() -> Prop:
    """Snow blown over those who lay down in it."""
    parts = [drift([(0, 0.10, 0.76, 0.66, 0.62), (-0.92, -0.10, 0.62, 0.52, 0.40), (0.80, 0.0, 0.50, 0.50, 0.48), (0.30, -0.62, 0.58, 0.44, 0.24), (-0.40, -0.50, 0.50, 0.40, 0.26)], "snow", 10, 520, 0.075)]
    parts += [arm((-0.42, -0.50, 0.12), (24, -22, -10), 0.46, 14, triangles=240, grip=0.7), remains.skull((0.44, -0.72, 0.28), 0.27, (-26, 10, 16), True, 260, seed=16), *bones([((0.72, -0.74, 0.14), (1.06, -0.62, 0.10))], 0.022, 17), pole([(0.62, 0.10, 0.36), (0.72, 0.02, 0.62), (0.76, 0.0, 0.70)], [0.020, 0.018, 0.014], "iron", 5, seed=20), beam((0.56, 0.04, 0.545), (0.80, 0.06, 0.56), 0.05, 0.016, "iron", 21, cuts=0)]
    parts += [remains.rag(((-1.10, -0.44, 0.34), (-0.80, -0.50, 0.32)), 0.26, "red_cloth", 22, 5, 3, 0.02, ragged=0.7), *spikes([((-1.16, 0.12, 0.16), (-1.34, 0.18, 0.60)), ((-1.02, 0.24, 0.18), (-1.12, 0.36, 0.52))], 0.045, 24, "ice", 5)]
    return Prop(parts, 512, mud=0.0, moss=0.0, shade_reach=0.4)


def ice_wall() -> Prop:
    """Where the lake's ice was pushed up on end, whoever was in it with it."""
    slabs = (((-1.62, 0.05), 0.92, 0.94, (-9, 8, 6)), ((-0.76, -0.06), 0.88, 1.18, (7, -7, -5)), ((0.10, 0.06), 0.92, 0.94, (-11, 6, 8)), ((0.92, -0.05), 0.84, 1.20, (6, -8, -4)), ((1.66, 0.04), 0.78, 0.80, (-8, 9, 5)))
    parts = [slab_of_ice((x, y, 0), wide * 1.08, tall * 1.28, 0.30, turn, 10 + index) for index, ((x, y), wide, tall, turn) in enumerate(slabs)]
    parts += [in_ice((-0.78, -0.27, 0.96), (8, -6, -4), 0.46, 20), in_ice((0.93, -0.25, 1.10), (6, -8, 6), 0.44, 21, False), in_ice((0.10, -0.12, 0.62), (-10, 6, 10), 0.40, 22)]
    parts += [arm((-1.40, -0.12, 0.72), (70, 0, -8), 0.36, 24, triangles=200, grip=0.2), arm((1.26, -0.20, 0.52), (64, 14, 20), 0.36, 25, triangles=200, grip=1.0), arm((0.42, -0.08, 0.98), (74, 0, 4), 0.32, 26, triangles=180, grip=0.3)]
    parts += [crystal((x, y, -0.05), radius, tall, "ice", lean, 5, 0.35, 30 + index) for index, (x, y, radius, tall, lean) in enumerate(((-1.18, -0.30, 0.12, 0.62, (22, -10, 0)), (0.54, 0.24, 0.16, 1.15, (-10, 10, 0)), (-0.30, 0.22, 0.16, 1.05, (-14, -8, 0)), (1.32, 0.18, 0.14, 1.00, (-8, 12, 0)), (0.50, -0.32, 0.09, 0.42, (26, 10, 0))))]
    parts += [drift([(-1.30, 0, 0.78, 0.46, 0.22), (0.0, 0, 0.78, 0.48, 0.20), (1.30, 0, 0.78, 0.46, 0.22), (-0.62, -0.10, 0.50, 0.40, 0.16), (0.68, -0.10, 0.50, 0.40, 0.16)], "snow", 40, 420, 0.09), *icicles([(-1.02, -0.27, 1.46, 0.30), (-0.88, -0.28, 1.50, 0.42), (0.74, -0.27, 1.58, 0.24), (1.14, -0.26, 1.50, 0.34)], 44)]
    parts += [moved(drift([(0, 0, 0.36, 0.16, 0.08)], "snow", 50, 60, 0.05), (0.93, -0.04, 1.62), turned((0, -8, 0)))]
    parts += [remains.skull((-0.30, -0.42, 0.22), 0.24, (-18, 0, -14), True, 200, "old_bone", 52)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.35)


def frozen_ship() -> Prop:
    """A ship of fools caught in the ice, stern high; somebody still keeps a light in the cabin."""
    stations = [(-2.86, 0.62, 1.05, 1.72), (-2.40, 0.80, 0.42, 1.60), (-1.70, 0.92, 0.12, 1.46), (-0.80, 0.97, 0.0, 1.36), (0.20, 0.97, 0.0, 1.32), (1.10, 0.86, 0.05, 1.38), (1.90, 0.60, 0.22, 1.52), (2.55, 0.10, 0.62, 1.74)]
    parts = hull(stations, 6, "dark_wood", 10, 0.045, lost=((-1, 3),), ends={(-1, 4): (0, 5), (1, 4): (1, 7)}) + gunwale(stations, 0.055, "wood", 40)
    parts += [part for index, (x, wide, top) in enumerate(((-1.70, 0.90, 1.46), (-0.80, 0.95, 1.46), (0.20, 0.95, 1.52), (1.10, 0.84, 1.46))) for part in frame(x, wide, 0.05, top, 0.050, "dark_wood", 44 + index * 3)]
    parts += [pole([(2.40, 0, 0.45), (2.60, 0, 1.20), (2.66, 0, 1.95)], [0.10, 0.09, 0.08], "dark_wood", 6, seed=58), beam((-2.80, 0, 0.75), (-2.92, 0, 1.75), 1.16, 0.08, "dark_wood", 59, (-1, 0, 0), 0, 0.04, 1)]
    parts += boards((-2.40, -0.72, 1.12), (4.30, 0, 0), (0, 1.44, 0), 6, 0.05, "wood", 60, 0.02, 0.04, broken=(1, 4))
    # The mast, its yard come askew and its sail in rags.
    parts += [pole([(0.24, 0, 0.30), (0.34, 0, 2.20), (0.62, 0, 4.20)], [0.135, 0.115, 0.075], "wood", 8, 2, 70, 0.06), pole([(0.44, -1.28, 3.42), (0.55, 0, 3.72), (0.50, 1.28, 4.02)], [0.045, 0.070, 0.045], "dark_wood", 6, 1, 71, 0.08), remains.lashing((0.55, 0, 3.72), (0, 0.2, 1), 0.12, 0.18, 72, 7)]
    parts += [remains.rag(((0.46, y - wide, 3.72 + (y - wide) * 0.234), (0.46, y + wide, 3.72 + (y + wide) * 0.234)), drop, "sailcloth", 74 + index, 6, 6, 0.05, (0.10, 0.10, 0.10), 0.55, out=(-1, 0, 0)) for index, (y, wide, drop) in enumerate(((-0.92, 0.27, 0.95), (-0.34, 0.27, 1.65), (0.28, 0.24, 0.75), (0.90, 0.27, 1.25)))]
    parts += icicles([(0.46, y, 3.68 + y * 0.234, long) for y, long in ((-1.18, 0.34), (-0.62, 0.22), (0.02, 0.40), (0.60, 0.44), (1.16, 0.26))], 80, 0.030) + noose((0.42, -0.64, 3.52), 0.60, 90)
    # The cabin in the stern.
    parts += [part for side in (-1, 1) for part in boards((-2.52, side * 0.72, 1.14), (1.34, 0, 0), (0, 0, 0.98), 4, 0.05, "wood", 100 + side * 5, 0.0, 0.03)] + [part for x in (-2.50, -1.20) for part in boards((x, -0.72, 1.14), (0, 1.44, 0), (0, 0, 0.98), 4, 0.05, "dark_wood", 112 + int(x * 2), 0.0, 0.03)] + [beam((x, side * 0.74, 1.10), (x, side * 0.74, 2.16), 0.11, 0.10, "dark_wood", 118 + index, cuts=1) for index, (x, side) in enumerate((x, side) for x in (-2.50, -1.86, -1.20) for side in (-1, 1))]
    parts += [beam((x, -0.765, 1.62), (x, -0.765, 1.92), 0.28, 0.02, "soul", 126 + index, cuts=0) for index, x in enumerate((-2.17, -1.54))] + [pole([(x, -0.785, 1.60), (x, -0.785, 1.94)], [0.016, 0.016], "iron", 4, seed=128 + index) for index, x in enumerate((-2.17, -1.54))]
    for side in (-1, 1):
        parts.append(beam((-2.68, side * 0.44, 2.33), (-1.02, side * 0.44, 2.33), 1.02, 0.07, "dark_wood", 130 + side, (0, side * 0.47, 0.88), 0, 0.04, 1))
    parts += [moved(drift([(0, 0, 0.80, 0.70, 0.22), (0.30, -0.1, 0.55, 0.60, 0.20)], "snow", 134, 160, 0.09), (-1.86, 0, 2.32)), moved(drift([(1.0, 0, 0.80, 0.62, 0.16)], "snow", 136, 100, 0.09), (0, 0, 1.16))]
    parts += icicles([(x, -0.92, 2.13, long) for x, long in ((-2.55, 0.22), (-2.36, 0.34), (-1.94, 0.26), (-1.74, 0.40), (-1.30, 0.30), (-1.12, 0.18))], 140, 0.028) + icicles([(x, -wide - 0.02, top - 0.02, long) for x, wide, top, long in ((-0.6, 0.98, 1.36, 0.36), (-0.3, 0.98, 1.34, 0.22), (0.5, 0.94, 1.34, 0.40), (0.9, 0.90, 1.36, 0.26), (1.4, 0.76, 1.43, 0.34))], 150, 0.030)
    # Its figurehead kept screaming until the ice reached it.
    parts += [pole([(2.30, 0, 1.62), (3.00, 0, 1.98), (3.46, 0, 2.28)], [0.080, 0.070, 0.045], "wood", 6, seed=160), screaming((2.80, 0, 1.45), 0.66, (6, 0, 90), "dark_wood", 161, 300, 0.8), remains.rope([(3.40, 0, 2.26), (2.0, 0, 3.05), (0.60, 0, 4.05)], 0.016, 1, 163), remains.rope([(-2.80, 0, 1.80), (-1.2, 0, 2.75), (0.60, 0, 4.05)], 0.016, 1, 164)]
    # Ice, pushed up all round it.
    floes = ((1.75, -0.98, 1.15, (26, 8, 12)), (0.55, -1.22, 0.85, (32, -10, -8)), (-0.90, -1.20, 1.25, (28, 6, 4)), (-2.20, -1.10, 0.95, (24, -12, -10)), (1.45, 1.08, 1.05, (-28, 8, -8)), (-0.40, 1.22, 1.25, (-24, -8, 6)), (-1.90, 1.15, 0.95, (-30, 6, 10)))
    parts += [slab_of_ice((x, y * 0.90, 0.12), 1.10, tall, 0.22, turn, 170 + index) for index, (x, y, tall, turn) in enumerate(floes)]
    parts += [drift([(-1.6, -0.95, 1.15, 0.50, 0.24), (0.3, -1.0, 1.25, 0.52, 0.20), (1.9, -0.45, 0.90, 0.80, 0.24), (1.6, 0.85, 0.95, 0.55, 0.22), (-0.6, 1.0, 1.30, 0.50, 0.20), (-2.2, 0.75, 0.70, 0.62, 0.24)], "snow", 180, 420, 0.13), in_ice((-0.92, -1.36, 0.46), (30, 6, 6), 0.42, 184), arm((0.86, -1.10, 0.50), (30, 20, 0), 0.42, 186, triangles=200), arm((-1.55, -1.24, 0.24), (26, -20, 0), 0.40, 187, triangles=200, grip=1.4)]
    parts += [remains.skull((0.10, -0.98, 1.46), 0.26, (-4, 0, -10), True, 220, seed=190), *remains.claw((0.42, -0.98, 1.38), 0.18, (-86, 0, 10), 0.5, 191)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.5)


def snowy_tree() -> Prop:
    """A dead tree with snow along its boughs and somebody on one of them."""
    rng = np.random.default_rng(3)
    trunk = [(0, 0, 0.0), (0.02, 0, 0.50), (-0.03, 0.02, 1.30), (0.04, 0, 2.10), (0.10, 0.04, 2.70)]
    parts = [pole(trunk, [0.24, 0.175, 0.145, 0.125, 0.09], "bark", 9, 2, 10, 0.14)] + roots(rng, 5, 0.11, 0.55, 12, "bark", 0.30)
    boughs = (((10, 1.40), 1.16, 0.62), ((130, 1.72), 0.98, 0.70), ((250, 1.95), 1.10, 0.50), ((70, 2.40), 0.95, 0.60), ((190, 2.62), 0.70, 0.70))
    for index, ((turn, high), long, rise) in enumerate(boughs):
        a = np.radians(turn)
        grew = grown(np.array((0.03, 0.01, high)), np.array((np.cos(a), np.sin(a), rise)), long, 0.075, np.random.default_rng(40 + index), 1, 50 + index * 40, "bark", 0.16, 0.60, 5)
        parts += grew
        # What fell on the bough's upper side stays there.
        line = grew[0].points.reshape(-1, 5, 3).mean(1)
        parts.append(pole([tuple(point + (0, 0, high)) for point, high in zip(line, (0.055, 0.055, 0.045, 0.035))], [0.030, 0.050, 0.044, 0.026], "snow", 6, 2, 60 + index, 0.22))
    parts += grown(np.array((0.10, 0.04, 2.66)), np.array((0.1, 0.1, 1.0)), 0.62, 0.085, np.random.default_rng(8), 1, 300, "bark", 0.16, 0.6, 5)
    parts += [sculpted([*put(face_of("bark"), (0, 0, 0), 1.0), ball((0, 0.24, 0), (0.42, 0.16, 0.54), CLAY, "bark", melt=0.05)], 0.055, 320, (-0.02, -0.12, 1.08), turned((2, 0, 4)), 0.50, seed=70), drift([(0, 0, 0.52, 0.46, 0.15), (-0.24, -0.22, 0.30, 0.28, 0.12)], "snow", 72, 150, 0.08)]
    parts += remains.chain([(0.62, 0.10, 1.90), (0.62, 0.10, 1.50)], 0.09, 74) + all_moved(remains.ribs((0, 0, 0.0), 0.42, (0, 0, 10), 6, 80, "old_bone") + [remains.skull((0.0, -0.03, 0.34), 0.25, (18, 0, 10), True, 230, "old_bone", 81)], (0.62, 0.10, 1.12)) + remains.shackle((0.62, 0.10, 1.46), 0.055, 0.013, (0, 0, 0), 84)
    parts += icicles([(0.40, 0.06, 1.70, 0.20), (-0.36, 0.42, 2.05, 0.24), (-0.18, -0.46, 2.24, 0.20)], 90, 0.022)
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.4)


def frozen_sinner() -> Prop:
    """A block cut from the lake of the traitors, one of them still in it to his chest; the ice took hold of him as he shouted."""
    rng = np.random.default_rng(19)
    ice = []
    for index, (x, y, z, wide, deep, tall) in enumerate(((0.0, 0.0, 0.48, 0.92, 0.88, 0.56), (-0.48, 0.30, 0.62, 0.48, 0.56, 0.58), (0.52, 0.22, 0.56, 0.46, 0.62, 0.60), (0.10, 0.62, 0.72, 0.62, 0.34, 0.56), (-0.40, -0.46, 0.40, 0.48, 0.44, 0.46), (0.46, -0.50, 0.34, 0.44, 0.42, 0.42))):
        ice.append(slab((x, y, z), (wide, deep, tall), CLAY, "ice", turned((rng.uniform(-5, 5), rng.uniform(-7, 7), rng.uniform(-14, 14))), 0.03, melt=0.0 if index == 0 else 0.02))
    ice += [ball((0, -0.02, 1.16), (0.44, 0.34, 0.20), CLAY, "ice", melt=0.04, cut=True), cut_off((0, 0, -0.03), (0, 0, -1), 0.8, CLAY, "ice"), limb([(-0.30, -0.94, 1.00), (-0.08, -0.96, 0.62), (-0.24, -0.98, 0.20)], [0.030, 0.028, 0.012], CLAY, "ice", cut=True)]
    parts = [sculpted(ice, 0.060, 1200, seed=10)]
    skin = "dead_skin"
    man = [limb([(0, 0.02, 0.92), (0, 0.0, 1.16), (0, 0.02, 1.36)], [(0.25, 0.17), (0.27, 0.18), (0.25, 0.14)], CLAY, skin), *[ball((side * 0.115, -0.12, 1.26), (0.13, 0.075, 0.095), CLAY, skin, melt=0.04) for side in (-1, 1)], *[limb([(0.20 * side, -0.10 - 0.012 * index, 1.14 - 0.055 * index), (0.08 * side, -0.165, 1.12 - 0.055 * index)], [0.016, 0.018], CLAY, skin, melt=0.02) for side in (-1, 1) for index in range(3)], limb([(0, 0.02, 1.36), (0.01, -0.02, 1.52)], [0.095, 0.085], CLAY, skin, melt=0.05)]
    man += [ball((0.01, 0.01, 1.70), (0.135, 0.155, 0.165), CLAY, skin, melt=0.03), *put(face_of(skin), (0.01, -0.06, 1.66), 0.35, (-16, 0, 6))]
    # One hand was pulling at the edge, the other had nearly got out.
    man += [limb([(-0.25, 0.02, 1.36), (-0.52, -0.16, 1.24), (-0.62, -0.50, 1.10)], [0.085, 0.068, 0.045], CLAY, skin, melt=0.04), limb([(0.25, 0.02, 1.36), (0.52, -0.02, 1.52), (0.60, -0.16, 1.80)], [0.085, 0.066, 0.044], CLAY, skin, melt=0.04)]
    man += [limb([(-0.62 + dx, -0.52, 1.10), (-0.64 + dx * 1.7, -0.63, 1.09), (-0.64 + dx * 1.8, -0.69, 1.00)], [0.026, 0.021, 0.014], CLAY, skin, melt=0.02) for dx in (-0.055, -0.018, 0.02, 0.055)] + [limb([(0.605 + dx, -0.17, 1.84), (0.615 + dx * 1.8, -0.20, 1.95), (0.62 + dx * 2.0, -0.26, 2.02)], [0.026, 0.020, 0.013], CLAY, skin, melt=0.02) for dx in (-0.055, -0.018, 0.02, 0.055)] + [ball((0.605, -0.165, 1.83), (0.055, 0.035, 0.05), CLAY, skin, melt=0.02)]
    man += [limb([(0.01 + x, 0.03, 1.84), (0.01 + x * 1.5, 0.10, 1.70), (0.01 + x * 1.7, 0.13, 1.48 + 0.05 * (index % 2))], [(0.055, 0.040), (0.050, 0.035), (0.018, 0.012)], CLAY, "charred", melt=0.015) for index, x in enumerate((-0.095, -0.05, 0.0, 0.05, 0.095))]
    parts += [sculpted(man, 0.026, 2300, seed=20)]
    # Ice on him, snow on the block, and those who are all the way in.
    parts += icicles([(0.40, -0.05, 1.42, 0.16), (0.50, -0.04, 1.47, 0.22), (-0.42, -0.12, 1.24, 0.14), (0.02, -0.21, 1.56, 0.12), (-0.86, -0.78, 0.76, 0.24), (0.70, -0.88, 0.70, 0.30), (0.84, -0.70, 0.74, 0.20)], 30, 0.026) + [in_ice((-0.42, -0.90, 0.46), (-4, 0, -8), 0.62, 40), in_ice((0.50, -0.90, 0.38), (6, 14, 10), 0.52, 41, False)]
    parts += [moved(drift([(0.0, 0.66, 0.60, 0.30, 0.10), (-0.52, 0.40, 0.30, 0.30, 0.07)], "snow", 50, 110, 0.06), (0, 0, 1.22)), drift([(-0.72, -0.72, 0.36, 0.34, 0.14), (0.80, -0.62, 0.30, 0.36, 0.12), (0.10, -0.92, 0.34, 0.20, 0.09)], "snow", 52, 180, 0.07), crystal((0.92, -0.92, 0.0), 0.10, 0.44, "ice", (8, 10, 0), seed=54), crystal((-0.98, -0.60, 0.0), 0.12, 0.56, "ice", (6, -10, 0), seed=55), remains.skull((-0.12, -1.02, 0.14), 0.23, (-14, 0, 12), True, 230, seed=56)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0.0, -0.15, 1.18), (0.22, 0.2, 0.12)),))


SHAPES = {
    "grim_frozen_ship": frozen_ship,
    "grim_frozen_sinner": frozen_sinner,
    "grim_ice_boulder": ice_boulder,
    "grim_ice_spikes": ice_spikes,
    "grim_ice_wall": ice_wall,
    "grim_snow_drift": snow_drift,
    "grim_snowy_tree": snowy_tree,
}
