"""The mines under Hell, where the greedy dig for gold they may not keep."""
from collections.abc import Sequence
import numpy as np

import remains
from forms import ball, cut_off, limb, slab
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from things import lantern
from timber import band, beam, staves
from walls import FRONT
from woods import face_of

from infernal.bits import CLAY, arm, bones, boulder, put, ring, rubble


def pick(foot: tuple[float, float, float], top: tuple[float, float, float], seed: int, size: float = 1.0) -> list[Part]:
    """A miner's pick, its two points across the end of its handle."""
    end = np.array(top)
    way = end - np.array(foot)
    way = way / np.linalg.norm(way)
    aside = np.cross(way, (0.0, 1.0, 0.001) if abs(way[1]) < 0.8 else (0.0, 0.0, 1.0))
    aside /= np.linalg.norm(aside)
    curve = [tuple(end - way * (0.10 * (reach / 0.36) ** 2) * size + aside * reach * size) for reach in (-0.36, -0.18, 0.0, 0.18, 0.36)]
    return [pole([foot, tuple(end + way * 0.05 * size)], [0.022 * size, 0.024 * size], "wood", 6, seed=seed, rough=0.08), pole(curve, [0.006 * size, 0.026 * size, 0.040 * size, 0.026 * size, 0.006 * size], "iron", 5, seed=seed + 1)]


def shovel(foot: tuple[float, float, float], top: tuple[float, float, float], seed: int) -> list[Part]:
    """A shovel, its blade at the top."""
    end = np.array(top)
    way = (end - np.array(foot)) / np.linalg.norm(end - np.array(foot))
    side = np.cross(way, (0, 1, 0))
    side /= np.linalg.norm(side)
    axes = np.stack([side, way, np.cross(side, way)], -1).astype(np.float32)
    return [pole([foot, tuple(end + way * 0.08)], [0.022, 0.022], "wood", 6, seed=seed, rough=0.08), panel([(-0.15, 0.0), (0.15, 0.0), (0.16, 0.28), (0.0, 0.42), (-0.15, 0.30)], 0.022, "iron", tuple(end), axes, seed + 1)]


def split_rock(lumps: list[tuple[tuple[float, float, float], tuple[float, float, float]]], cuts: Sequence[tuple[float, float, float]], middle: tuple[float, float, float], paint: str, seed: int, step: float, triangles: int, more: list | None = None) -> Part:
    """Rock of a few lumps, split off along flat faces: which way each looks (round and up, in degrees) and how far out it is."""
    forms = [ball(at, radii, CLAY, paint, melt=0.06 if index else 0.0) for index, (at, radii) in enumerate(lumps)]
    for turn, up, out in cuts:
        a, b = np.radians(turn), np.radians(up)
        way = np.array((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)))
        forms.append(cut_off(tuple(np.array(middle) + way * out), tuple(way), 2.5, CLAY, paint))
    return sculpted(forms + (more or []), step, triangles, seed=seed)


def gold_vein() -> Prop:
    """A rock split open, its gold showing, and the one who found it, who would not stop."""
    seam = [((-1.02, -0.80, 0.18), 0.13), ((-0.56, -0.74, 0.52), 0.19), ((-0.30, -0.76, 0.84), 0.20), ((-0.04, -0.70, 1.12), 0.18), ((0.26, -0.54, 1.36), 0.15), ((0.42, -0.30, 1.56), 0.10)]
    crack = [limb([at for at, _ in seam], [size * 1.35 for _, size in seam], CLAY, "pit", cut=True, lined=True)]
    rock = split_rock([((0, 0.14, 0.30), (1.28, 1.00, 1.38)), ((1.02, -0.32, 0.18), (0.62, 0.58, 0.60)), ((-1.02, -0.30, 0.10), (0.56, 0.60, 0.48))], [(-90, 12, 0.86), (-40, 24, 1.10), (-150, 20, 1.14), (20, 18, 1.16), (90, 20, 0.90), (160, 30, 1.14), (-100, 52, 1.16), (60, 60, 1.18), (-20, 62, 1.24)], (0, 0.05, 0.25), "cave_stone", 10, 0.065, 900, crack)
    parts = [rock]
    rng = np.random.default_rng(14)
    # Lumps of gold crowd in the crack.
    for (first, r0), (last, r1) in zip(seam, seam[1:]):
        for share in (0.0, 0.33, 0.66):
            at = np.array(first) * (1 - share) + np.array(last) * share + rng.uniform(-0.05, 0.05, 3) + (0, 0.05, 0)
            size = (r0 * (1 - share) + r1 * share) * rng.uniform(0.65, 0.95)
            parts.append(sculpted([slab((0, 0, 0), (size, size * 0.8, size * 0.75), CLAY, "gold_ore", turned(rng.uniform(-40, 40, 3)), 0.02), slab((size * 0.4, -size * 0.3, size * 0.3), (size * 0.55, size * 0.5, size * 0.5), CLAY, "gold_ore", turned(rng.uniform(-40, 40, 3)), 0.02)], size / 4, 40, tuple(at), seed=int(rng.integers(1000))))
    parts += pick((0.98, -1.12, 0.72), (0.56, -0.66, 1.08), 40) + pick((-0.06, -1.24, 0.12), (0.18, -0.74, 0.58), 44)
    # He dug on until there was nothing on his bones.
    parts += [remains.skull((0.44, -0.98, 0.17), 0.29, (-22, 0, -26), True, 270, seed=50), *remains.ribs((0.74, -0.98, 0.16), 0.48, (-72, 0, 74), 6, 51, "old_bone"), *remains.claw((-0.42, -0.88, 0.74), 0.22, (40, 10, 10), 0.6, 52), *bones([((-0.44, -0.92, 0.70), (-0.30, -1.10, 0.42))], 0.026, 53)]
    parts += rubble([(-0.52, -1.06, 0.07, 0.15), (-0.20, -1.14, 0.04, 0.09), (1.34, -0.80, 0.06, 0.13)], 56, "cave_stone") + rubble([(-0.78, -1.10, 0.05, 0.10), (0.10, -1.08, 0.04, 0.07)], 58, "gold_ore") + remains.candle((1.06, -0.52, 0.66), 0.10, 0.034, 60) + remains.chain([(0.58, -1.10, 0.05), (0.90, -1.22, 0.03), (1.20, -1.10, 0.03)], 0.08, 62)
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.45, stains=(Stain("blood", (-0.36, -0.85, 0.72), (0.20, 0.15, 0.20)),))


def mine_mouth() -> Prop:
    """A timbered way into the rock, dark inside, and what is written over it is a goat's skull."""
    lumps = [((0, 0.80, 0.30), (2.40, 1.36, 2.65)), ((-1.92, -0.20, 0.20), (0.84, 0.80, 1.05)), ((1.95, -0.32, 0.15), (0.74, 0.70, 0.82)), ((-1.10, 0.50, 1.40), (0.95, 0.90, 1.00)), ((1.15, 0.70, 1.20), (1.00, 0.95, 0.95))]
    cuts = [(-90, 8, 1.35), (-52, 26, 2.10), (-130, 28, 2.15), (15, 20, 2.45), (165, 22, 2.45), (90, 16, 1.75), (-90, 48, 1.92), (60, 50, 2.25), (125, 52, 2.35), (-20, 58, 2.35), (-160, 62, 2.35)]
    way_in = [slab((0, -0.50, 0.90), (0.78, 1.30, 0.98), CLAY, "pit", rounding=0.12, cut=True, lined=True)]
    faces = put(face_of("cave_stone"), (-1.86, -0.92, 0.62), 0.62, (-8, 0, -16)) + put(face_of("cave_stone"), (1.42, -0.62, 1.86), 0.52, (-14, 0, 12))
    parts = [split_rock(lumps, cuts, (0, 0.45, 0.30), "cave_stone", 10, 0.105, 1500, way_in + faces)]
    parts += [beam((side * 1.00, -0.84, 0.0), (side * 0.90, -0.84, 2.16), 0.27, 0.28, "dark_wood", 12 + side, cuts=2, rough=0.09) for side in (-1, 1)] + [beam((-1.34, -0.86, 2.26), (1.32, -0.86, 2.18), 0.34, 0.34, "wood", 15, cuts=3, rough=0.09), *[beam((side * 0.88, -0.86, 1.62), (side * 0.44, -0.86, 2.08), 0.17, 0.18, "dark_wood", 17 + side, cuts=0) for side in (-1, 1)], *[beam((side * 0.84, 0.10, 0.0), (side * 0.78, 0.10, 1.86), 0.20, 0.20, "dark_wood", 20 + side, cuts=0) for side in (-1, 1)], beam((-0.90, 0.10, 1.86), (0.90, 0.10, 1.84), 0.20, 0.20, "dark_wood", 23, cuts=0)]
    parts += remains.beast_skull((0, -1.10, 2.36), 0.80, (-8, 0, 0), 560, 26) + [remains.nail((x, -1.04, z), FRONT, 0.035, 28 + index) for index, (x, z) in enumerate(((-1.14, 2.26), (1.10, 2.20), (-0.96, 2.10), (0.90, 2.06)))]
    parts += lantern((1.18, -1.04, 2.10), 32, 0.86) + [beam((1.18, -0.90, 2.13), (1.18, -1.14, 2.13), 0.05, 0.05, "iron", 38, (0, 0, 1), cuts=0)]
    # The track out of it.
    parts += [beam((-0.56, y, 0.045), (0.56, y, 0.045), 0.18, 0.09, "dark_wood", 40 + index, (0, 0, 1), cuts=1) for index, y in enumerate((-1.56, -1.18, -0.80, -0.42))] + [beam((side * 0.36, -1.70, 0.12), (side * 0.36, -0.10, 0.12), 0.08, 0.07, "iron", 46 + side, (0, 0, 1), cuts=1) for side in (-1, 1)]
    parts += [remains.skull((-1.18, -1.20, 0.14), 0.27, (-14, 0, -20), True, 230, seed=50), *remains.claw((0.10, -0.62, 0.12), 0.24, (-84, 0, 10), 1.6, 51), *remains.parchment((-0.98, -1.00, 1.36), FRONT, 0.24, 0.38, 52), *remains.chain([(-1.0, -1.02, 1.72), (-1.24, -1.12, 1.10), (-1.12, -1.20, 0.40)], 0.11, 54), *pick((1.28, -1.28, 0.02), (1.02, -1.04, 0.92), 58), *rubble([(1.02, -1.42, 0.07, 0.15), (-1.46, -1.32, 0.08, 0.18), (1.40, -1.30, 0.06, 0.14)], 60, "cave_stone")]
    parts += [remains.rag(((-0.62, -0.72, 2.02), (0.10, -0.72, 2.00)), 0.62, "sacking", 64, 8, 5, 0.06, ragged=0.8)]
    return Prop(parts, 1024, mud=0.4, moss=0.35, shade_reach=0.7)


def ore_cart() -> Prop:
    """An iron-bound cart on a bit of track, heaped with ore and with one who fell behind."""
    parts = [beam((-1.20, side * 0.40, 0.14), (1.20, side * 0.40, 0.14), 0.09, 0.09, "iron", 10 + side, (0, 0, 1), 0, 0.05, 2) for side in (-1, 1)] + [beam((x, -0.60, 0.05), (x, 0.60, 0.05), 0.20, 0.10, "dark_wood", 14 + index, (0, 0, 1), cuts=1) for index, x in enumerate((-0.95, -0.32, 0.32, 0.95))]
    parts += [part for sx in (-1, 1) for sy in (-1, 1) for part in (lathe([(0.0, -0.05), (0.17, -0.045), (0.25, -0.035), (0.25, 0.035), (0.17, 0.045), (0.0, 0.05)], "iron", 12, (sx * 0.45, sy * 0.42, 0.42), turned((90, 0, 0)), 20 + sx + 2 * sy, 0.02), lathe([(0.075, 0.0), (0.05, 0.06), (0.0, 0.07)], "iron", 7, (sx * 0.45, sy * 0.47, 0.42), turned((sy * -90, 0, 0)), 24))]
    parts += [pole([(x, -0.46, 0.42), (x, 0.46, 0.42)], [0.040, 0.040], "iron", 6, seed=30) for x in (-0.45, 0.45)]
    # The tub, wider at its top: planks inside bands of iron.
    def corner(sx: float, sy: float, high: float) -> tuple[float, float, float]:
        return (sx * (0.58 + 0.20 * high), sy * (0.34 + 0.15 * high), 0.52 + 0.74 * high)

    for side in (-1, 1):
        parts += [beam(corner(-1.0, side, (row + 0.5) / 3), corner(1.0, side, (row + 0.5) / 3), 0.245, 0.055, "dark_wood" if row % 2 else "wood", 34 + row + 4 * side, (0, side, -0.2), 0, 0.04, 1) for row in range(3)]
        parts += [beam(corner(side, -0.96, (row + 0.5) / 3), corner(side, 0.96, (row + 0.5) / 3), 0.245, 0.055, "dark_wood", 44 + row + 4 * side, (side, 0, -0.27), 0, 0.04, 1) for row in range(3)]
        parts += [beam(tuple(np.array(corner(x, side, -0.02)) + (0, side * 0.035, 0)), tuple(np.array(corner(x, side, 1.04)) + (0, side * 0.035, 0)), 0.09, 0.025, "iron", 54 + int(x * 10) + side, (0, side, -0.2), cuts=0) for x in (-0.62, 0.62)]
        parts += [beam(tuple(np.array(corner(-1.03, side, 1.0)) + (0, side * 0.03, 0)), tuple(np.array(corner(1.03, side, 1.0)) + (0, side * 0.03, 0)), 0.11, 0.04, "iron", 60 + side, (0, side, 0), cuts=0), beam(tuple(np.array(corner(side, -1.03, 1.0)) + (side * 0.03, 0, 0)), tuple(np.array(corner(side, 1.03, 1.0)) + (side * 0.03, 0, 0)), 0.11, 0.04, "iron", 64 + side, (side, 0, 0), cuts=0)]
    parts += [beam((-0.56, 0, 0.55), (0.56, 0, 0.55), 0.66, 0.06, "dark_wood", 68, (0, 0, 1), cuts=0)]
    rng = np.random.default_rng(70)
    for index in range(17):
        x, y = rng.uniform(-0.62, 0.62), rng.uniform(-0.34, 0.34)
        size = rng.uniform(0.13, 0.22)
        parts += rubble([(x, y, 1.20 + 0.20 * (1 - (x / 0.75) ** 2) * (1 - (y / 0.5) ** 2) + rng.uniform(-0.02, 0.05), size)], 72 + index, "gold_ore" if index % 5 in (1, 3) else "cave_stone", 40)
    parts += [remains.skull((-0.30, -0.36, 1.46), 0.27, (-10, 0, -14), True, 250, seed=100), *remains.claw((0.40, -0.52, 1.27), 0.24, (152, 0, 0), 1.0, 101, "dead_skin", 0.9), remains.bone((0.42, 0.06, 1.46), (0.86, -0.16, 1.40), 0.032, 104)]
    parts += remains.chain([(0.80, 0, 0.66), (0.98, -0.02, 0.44), (1.15, 0.05, 0.20)], 0.10, 106) + remains.parchment((-0.10, -0.46, 0.88), (0, -1, -0.2), 0.20, 0.28, 110)
    return Prop(parts, 1024, mud=0.45, moss=0.05, shade_reach=0.35, stains=(Stain("blood", (0.40, -0.48, 1.05), (0.16, 0.12, 0.28)),))


def rails() -> Prop:
    """Four metres of mine track, somebody run over on it."""
    parts = [beam((-1.98, 0, 0.015), (1.98, 0, 0.015), 1.42, 0.05, "cave_stone", 10, (0, 0, 1), 0, 0.03, 5)]
    parts += [beam((-1.75 + index * 0.5, -0.70 + 0.05 * (index % 3), 0.085), (-1.75 + index * 0.5 + (0.05, -0.04, 0.0, -0.06)[index % 4], 0.70 - 0.06 * (index % 2), 0.085), 0.23, 0.10, "dark_wood", 12 + index, (0, 0, 1), cuts=1, rough=0.09, ends=("broken", "sawn") if index == 4 else ("sawn", "sawn")) for index in range(8)]
    parts += [beam((-2.0, side * 0.42, 0.185), (2.0, side * 0.42, 0.185), 0.085, 0.10, "iron", 22 + side, (0, 0, 1), 0.004, 0.05, 3) for side in (-1, 1)] + [remains.nail((-1.75 + index * 0.5, side * 0.35, 0.135), (0, 0, 1), 0.022, 26 + index) for index in range(8) for side in (-1, 1)]
    parts += rubble([(-1.50, 0.12, 0.06, 0.10), (-0.98, -0.18, 0.06, 0.09), (0.02, 0.10, 0.06, 0.09), (0.98, 0.16, 0.06, 0.10), (1.52, -0.12, 0.06, 0.09), (-0.46, -0.60, 0.05, 0.08), (0.50, 0.60, 0.05, 0.08)], 40, "cave_stone", 30) + rubble([(0.52, -0.14, 0.07, 0.06)], 42, "gold_ore", 30)
    parts += [*remains.claw((-0.24, -0.54, 0.06), 0.20, (-84, 0, 14), 0.9, 44), remains.bone((0.42, -0.62, 0.07), (0.76, -0.56, 0.07), 0.024, 47)]
    return Prop(parts, 1024, mud=0.5, moss=0.1, shade_reach=0.25, stains=(Stain("blood", (-0.24, -0.36, 0.15), (0.34, 0.26, 0.10)),))


def tool_barrel() -> Prop:
    """A barrel of picks and shovels, a dead miner's helmet with its candle lit beside it."""
    parts = staves([(0.41, 0.0), (0.485, 0.28), (0.495, 0.55), (0.42, 0.90)], 13, 0.035, "wood", 10, lost=(5,), broken=(9,)) + [band(radius, (0, 0, high), 0.075, 0.014, sides=13, seed=24 + index) for index, (radius, high) in enumerate(((0.462, 0.16), (0.505, 0.44), (0.470, 0.74)))] + [lathe([(0.40, 0.66), (0.0, 0.70)], "pit", 11, seed=28)]
    parts += pick((-0.05, 0.02, 0.30), (-0.36, 0.08, 1.70), 30, 1.12) + shovel((0.05, 0.06, 0.30), (0.48, 0.12, 1.80), 34) + pick((0.02, -0.06, 0.30), (0.08, -0.14, 2.02), 38, 1.12) + [remains.bone((-0.10, 0.20, 0.50), (-0.24, 0.30, 1.22), 0.034, 42), pole([(0.16, -0.14, 0.40), (0.30, -0.24, 1.30)], [0.018, 0.022], "iron", 5, seed=43)]
    helmet = [ball((0, 0, 0.02), (0.185, 0.21, 0.20), CLAY, "iron"), ball((0, 0, -0.02), (0.29, 0.31, 0.035), CLAY, "iron", melt=0.02), cut_off((0, 0, -0.05), (0, 0, -1), 0.6, CLAY, "iron")]
    parts += [sculpted(helmet, 0.03, 220, (0.62, -0.36, 0.23), turned((-8, 6, 10)), seed=46), remains.skull((0.62, -0.40, 0.13), 0.24, (-4, 0, 10), True, 230, seed=47), *remains.candle((0.60, -0.42, 0.42), 0.13, 0.036, 48)]
    parts += rubble([(0.32, -0.56, 0.05, 0.09)], 52, "gold_ore") + [*remains.claw((-0.40, -0.46, 0.05), 0.20, (-82, 0, -30), 0.8, 53), remains.rope([(-0.46, 0.0, 0.76), (-0.58, -0.08, 0.50), (-0.52, -0.14, 0.22), (-0.62, -0.20, 0.03)], 0.020, 3, 56)]
    return Prop(parts, 512, mud=0.35, moss=0.1, shade_reach=0.3, stains=(Stain("blood", (0.36, -0.2, 1.1), (0.10, 0.10, 0.2)),))


def windlass() -> Prop:
    """A windlass over a square shaft that glows from far below; what is in the bucket isn't ore."""
    parts = [beam((-1.0, side * 0.86, 0.14 + 0.235 * row), (1.0, side * 0.86, 0.14 + 0.235 * row), 0.23, 0.26, "dark_wood" if row else "wood", 10 + row + 3 * side, (0, side, 0), 0, 0.07, 2) for side in (-1, 1) for row in range(2)] + [beam((side * 0.86, -0.90, 0.14 + 0.235 * row), (side * 0.86, 0.90, 0.14 + 0.235 * row), 0.23, 0.24, "wood" if row else "dark_wood", 20 + row + 3 * side, (side, 0, 0), 0, 0.07, 2) for side in (-1, 1) for row in range(2)]
    parts += [beam((0, 0, 0.02), (0, 0, 0.10), 1.55, 1.55, "pit", 28, bend=0, rough=0, cuts=0), lathe([(0.52, 0.112), (0.30, 0.130), (0.0, 0.132)], "lava", 11, seed=29, rough=0.18)]
    for side in (-1, 1):
        parts += [beam((side * 0.96, way * 0.74, 0.30), (side * 0.90, way * 0.03, 2.06), 0.15, 0.13, "dark_wood", 32 + side + 3 * way, (side, 0, 0), cuts=2) for way in (-1, 1)] + [beam((side * 0.95, -0.40, 1.02), (side * 0.95, 0.40, 1.02), 0.12, 0.08, "wood", 40 + side, (side, 0, 0), cuts=0)]
    parts += [pole([(-0.98, 0, 1.90), (0.98, 0, 1.90)], [0.150, 0.150], "wood", 9, seed=44, rough=0.06)] + [ring((x, 0, 1.90), 0.168, 0.027, (0, 90, 0), "rope", 11, 46 + index) for index, x in enumerate(np.linspace(-0.13, 0.13, 6))] + [remains.rope([(0.0, -0.175, 1.88), (0.0, -0.18, 1.18)], 0.022, 3, 54)]
    parts += [pole([(0.96, 0, 1.90), (1.22, 0, 1.90), (1.23, -0.12, 1.74), (1.24, -0.30, 1.56), (1.44, -0.30, 1.55)], [0.030, 0.030, 0.026, 0.026, 0.030], "iron", 6, seed=58), remains.bone((1.24, -0.30, 1.555), (1.46, -0.30, 1.55), 0.030, 59)]
    # The bucket and its passengers.
    parts += all_moved(staves([(0.20, 0.0), (0.25, 0.20), (0.28, 0.42)], 10, 0.028, "wood", 60, lost=(7,)) + [band(0.232, (0, 0, 0.10), 0.05, 0.012, sides=10, seed=71), band(0.275, (0, 0, 0.34), 0.05, 0.012, sides=10, seed=72), pole([(-0.27, 0, 0.38), (-0.17, 0, 0.60), (0, 0, 0.68), (0.17, 0, 0.60), (0.27, 0, 0.38)], [0.014] * 5, "iron", 5, seed=73), lathe([(0.24, 0.30), (0.0, 0.32)], "gore", 9, seed=74), remains.skull((-0.02, -0.06, 0.40), 0.24, (-8, 0, -8), True, 230, seed=75), *remains.claw((0.16, -0.18, 0.40), 0.19, (24, 14, 0), 0.7, 76)], (0.0, -0.18, 0.56))
    parts += [remains.skull((-0.86, -0.98, 0.60), 0.25, (-6, 0, -12), True, 220, "old_bone", 80), *remains.candle((0.62, -0.86, 0.49), 0.12, 0.036, 81), *remains.chain([(0.95, -0.42, 1.10), (1.08, -0.72, 0.80), (1.05, -0.95, 0.30)], 0.09, 83), arm((-0.42, -0.62, 0.34), (10, 8, 6), 0.40, 90, "charred", 200, 1.4)]
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.4, stains=(Stain("blood", (0, -0.3, 0.75), (0.3, 0.25, 0.25)),))


def pit_props() -> Prop:
    """Two frames of heavy timber holding up a slab of roof, and what the last of it fell on."""
    parts = []
    for index, y in enumerate((-0.6, 0.6)):
        slant = -0.05 if index == 0 else 0.06
        parts += [beam((side * (1.05 - slant), y, 0.0), (side * (1.05 + slant * 0.6), y, 2.32), 0.25, 0.24, "dark_wood", 10 + 4 * index + side, cuts=3, rough=0.09) for side in (-1, 1)] + [beam((-1.35, y, 2.42 + slant), (1.35, y, 2.42 - slant), 0.28, 0.27, "wood", 18 + index, cuts=3, rough=0.09), *[beam((side * 1.02, y, 1.72), (side * 0.52, y, 2.30), 0.14, 0.13, "wood", 20 + 4 * index + side, cuts=0) for side in (-1, 1)]]
    layers = [slab((0.02, 0, -0.16), (1.24, 0.88, 0.11), CLAY, "cave_stone", turned((1, 2, 3)), 0.03), slab((-0.12, 0.05, 0.06), (1.08, 0.80, 0.13), CLAY, "cave_stone", turned((-2, -3, -7)), 0.03, melt=0.02), slab((0.22, -0.04, 0.26), (0.78, 0.62, 0.10), CLAY, "cave_stone", turned((3, 4, 12)), 0.03, melt=0.02), slab((-0.52, 0.10, 0.27), (0.40, 0.46, 0.09), CLAY, "cave_stone", turned((-4, 6, -20)), 0.03, melt=0.02)]
    layers += [cut_off((np.cos(a) * out, np.sin(a) * out * 0.72, 0), (np.cos(a), np.sin(a), 0.25), 1.2, CLAY, "cave_stone") for a, out in ((0.7, 1.12), (2.3, 1.16), (-2.5, 1.14), (-0.6, 1.10))]
    parts += [sculpted(layers, 0.060, 620, (0.03, 0, 2.80), seed=30)]
    parts += [boulder((0.38, 0.05, 0.24), (0.44, 0.38, 0.32), "cave_stone", 34, 150, 4), *rubble([(-0.34, -0.38, 0.13, 0.26), (0.84, -0.36, 0.09, 0.18), (-0.62, 0.30, 0.08, 0.17), (-0.10, 0.62, 0.07, 0.14)], 36, "cave_stone", 60)]
    # Who is under it.
    parts += [arm((0.10, -0.36, 0.10), (60, 0, -20), 0.52, 40, triangles=240, grip=0.9), remains.skull((-0.05, -0.66, 0.14), 0.26, (-20, 0, 10), True, 240, seed=41), *bones([((0.62, -0.42, 0.05), (0.92, -0.66, 0.04)), ((0.74, -0.32, 0.06), (1.02, -0.50, 0.05))], 0.028, 42)]
    parts += remains.chain([(-0.60, -0.62, 2.32), (-0.60, -0.62, 1.52)], 0.13, 46) + remains.shackle((-0.60, -0.62, 1.42), 0.075, 0.018, (90, 0, 0), 48) + lantern((0.55, -0.62, 2.28), 50, 0.86) + remains.parchment((1.05, -0.74, 1.40), FRONT, 0.20, 0.32, 56) + [remains.rag(((-1.10, -0.74, 2.44), (-0.76, -0.74, 2.44)), 0.62, "red_cloth", 60, 5, 5, 0.03, ragged=0.7), remains.lashing((1.05, 0.6, 2.24), (0, 0, 1), 0.16, 0.14, 62), remains.lashing((-1.03, -0.6, 2.26), (0, 0, 1), 0.16, 0.14, 63)]
    return Prop(parts, 1024, mud=0.4, moss=0.15, shade_reach=0.5, stains=(Stain("blood", (0.15, -0.35, 0.08), (0.45, 0.30, 0.10)),))


SHAPES = {
    "grim_gold_vein": gold_vein,
    "grim_mine_mouth": mine_mouth,
    "grim_ore_cart": ore_cart,
    "grim_pit_props": pit_props,
    "grim_rails": rails,
    "grim_tool_barrel": tool_barrel,
    "grim_windlass": windlass,
}
