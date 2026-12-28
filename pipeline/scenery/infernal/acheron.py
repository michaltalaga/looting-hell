"""The banks of the rivers of Hell, and what waits there for the dead: the ferryman's boat, his hut and his pier."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, lathe, panel, pole, turned
from sculpted import sculpted
from straw import thatched, verge
from things import lantern
from timber import beam, boards
from treasure import coins
from walls import FRONT, crooked, old_door, planked
from woods import roots

from infernal.bits import CLAY, arm, bones, boulder, drift, repainted, rubble
from infernal.boats import frame, gunwale, hull, oar


def river(seed: int, paint: str) -> list[Part]:
    """The banks of a stretch of river four metres long and three wide, to lay end to end: stones in heaps, some lying in the water, bare bank between. The game draws what runs there."""
    rng = np.random.default_rng(seed)
    made = []
    small = []
    for side in (-1, 1):
        for middle in rng.permutation((-1.50, -0.72, 0.12, 0.88, 1.52))[: 3 if side == 1 else 2]:
            wide = rng.uniform(0.24, 0.52)
            x, y = float(np.clip(middle + rng.uniform(-0.2, 0.2), wide - 1.96, 1.96 - wide)), side * rng.uniform(1.25, 1.42)
            made.append(boulder((x, y, wide * 0.18), (wide, wide * rng.uniform(0.5, 0.75), wide * rng.uniform(0.55, 0.85)), paint, seed + len(made), 150))
            for turn, size in zip(rng.uniform(0, 6.28, 3), wide * rng.uniform(0.25, 0.5, 3)):
                out = wide * rng.uniform(1.0, 1.7)
                small.append((float(np.clip(x + out * np.cos(turn), -1.8, 1.8)), float(np.clip(y + 0.6 * out * np.sin(turn), -1.6, 1.6)), size * 0.3, size))
    # The banks reach the ends of the stretch, so that it keeps its size.
    return made + rubble([*small, (-1.84, -1.58, 0.04, 0.16), (1.84, 1.58, 0.04, 0.16)], seed + 40, paint)


def black_river() -> Prop:
    """Black water; those who tried to swim it are still at it."""
    parts = [*river(71, "crag"), remains.skull((0.72, 0.30, 0.10), 0.32, (-30, 0, 30), True, 260, "old_bone", 60), arm((-0.80, -0.20, -0.08), (4, 10, 20), 0.76, 61), arm((-0.42, 0.35, -0.12), (-10, -24, 160), 0.62, 62), *remains.claw((1.35, -0.62, 0.14), 0.22, (14, 10, 40), 0.9, 63)]
    parts += [*remains.chain([(1.50, 1.20, 0.34), (1.22, 0.98, 0.10), (0.95, 0.80, -0.02)], 0.12, 68)]
    return Prop(parts, 1024, mud=0.35, moss=0.4, shade_reach=0.4)


def blood_river() -> Prop:
    """Boiling blood, for the violent: bones cooked clean along it."""
    parts = [*river(79, "crag"), *remains.ribs((-0.32, 0.02, 0.18), 0.62, (62, 0, 14), 5, 60), remains.skull((0.92, -0.24, 0.10), 0.31, (-26, 0, -20), True, 260, seed=64), remains.skull((-1.30, -1.22, 0.26), 0.26, (-14, 10, 30), False, 200, seed=65)]
    parts += remains.claw((0.36, 0.55, 0.14), 0.24, (-8, -12, 200), 1.1, 66) + bones([((1.12, 1.14, 0.12), (1.44, 1.30, 0.20)), ((-0.35, -1.36, 0.05), (0.05, -1.46, 0.05))], 0.026, 68)
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.4, stains=tuple(Stain("blood", (x, side * 1.20, 0.05), (0.62, 0.34, 0.22)) for x in (-1.4, -0.4, 0.6, 1.5) for side in (-1, 1)))


def ferry() -> Prop:
    """Charon's boat drawn up on the bank: a long black hull, a green lamp on its sternpost, and the fares in the bottom of it."""
    stations = [(-2.12, 0.24, 0.12, 0.88), (-1.40, 0.56, 0.05, 0.66), (-0.2, 0.68, 0.03, 0.58), (1.0, 0.56, 0.05, 0.66), (1.75, 0.28, 0.14, 0.84), (2.16, 0.04, 0.34, 1.10)]
    parts = hull(stations, 5, "dark_wood", 10, 0.034, full=0.66) + gunwale(stations, 0.040, "wood", 30) + [panel([(-0.22, 0.0), (0.22, 0.0), (0.27, 0.68), (-0.27, 0.68)], 0.05, "dark_wood", (-2.13, 0, 0.18), turned((0, 0, -90)) @ turned((90, 0, 0)), 32)]
    for index, x in enumerate((-1.45, -0.4, 0.65, 1.5)):
        wide, top = np.interp(x, [each[0] for each in stations], [each[1] for each in stations]), np.interp(x, [each[0] for each in stations], [each[3] for each in stations])
        parts += frame(x, wide * 0.95, 0.07, top - 0.02, 0.030, "dark_wood", 34 + index * 3, full=0.66)
    parts += [beam((x, -0.62, 0.50), (x, 0.62, 0.50), 0.28, 0.055, "wood", 46 + index, (0, 0, 1), cuts=1) for index, x in enumerate((-0.9, 0.35))]
    # The lamp hangs from what grew out of the stern: a neck of bone with a head on it.
    parts += [pole([(-2.13, 0, 0.55), (-2.32, 0, 1.15), (-2.33, 0, 1.70), (-2.12, 0, 1.94), (-1.92, 0, 1.90)], [0.068, 0.058, 0.050, 0.042, 0.032], "dark_wood", 6, 2, 50, 0.08), *repainted(lantern((-1.93, 0, 1.88), 51, 0.86), {"ember": "soul"})]
    parts += [pole([(2.14, 0, 0.50), (2.21, 0, 1.18)], [0.055, 0.045], "dark_wood", 6, seed=54), *remains.beast_skull((2.12, 0, 0.98), 0.44, (0, 0, 90), 300, 55), *oar((-1.62, -0.94, 0.10), (0.72, -0.34, 1.12), 58, "wood")]
    parts += [coins((1.02, 0.04, 0.20), 0.42, 0.24, 62, "hoard"), coins((-0.25, -0.10, 0.10), 0.34, 0.12, 63, "hoard"), remains.skull((-0.42, 0.22, 0.26), 0.24, (-20, 0, -60), False, 220, seed=64), remains.rag(((-1.05, 0.60, 0.72), (-0.35, 0.66, 0.66)), 0.55, "black_cloth", 65, 7, 5, 0.03, (0, 0.06, 0), out=(0, 1, 0)), remains.rope([(-1.1, 0.0, 0.10), (-1.35, 0.20, 0.13), (-1.55, -0.02, 0.15), (-1.32, -0.18, 0.13), (-1.18, 0.06, 0.15)], 0.022, 3, 66)]
    parts += [remains.skull((x, side * (np.interp(x, [each[0] for each in stations], [each[1] for each in stations]) + 0.07), 0.44), 0.17, (-4, 0, 0 if side < 0 else 180), False, 150, "old_bone", 70 + index) for index, (x, side) in enumerate((x, side) for x in (-1.15, 0.05, 1.10) for side in (-1, 1))]
    return Prop(parts, 1024, mud=0.45, moss=0.3, shade_reach=0.35)


def pier() -> Prop:
    """A crooked landing stage on thick piles, a bell to call the ferry with, and somebody who called it in vain."""
    parts = []
    for index, x in enumerate(np.arange(8) * 0.44 - 1.5):
        if index != 5:
            rise = 0.5 + 0.03 * np.sin(index * 2.4)
            tilt = 0.06 * np.sin(index * 1.7)
            parts.append(beam((x - tilt, -0.86 + 0.05 * (index % 3), rise), (x + tilt, 0.84 - 0.04 * (index % 2), rise + 0.02), 0.38, 0.075, "marsh_wood" if index % 3 else "dark_wood", 10 + index, (0, 0, 1), cuts=1, rough=0.09, ends=("broken", "sawn") if index in (2, 6) else ("sawn", "sawn")))
    parts += [beam((-1.66, side * 0.62, 0.40), (1.70, side * 0.62, 0.41), 0.12, 0.13, "dark_wood", 20 + side, cuts=2) for side in (-1, 1)]
    tops = ((-1.45, -1, 1.15), (-1.45, 1, 0.9), (0.0, -1, 0.7), (0.0, 1, 1.18), (1.5, -1, 1.5), (1.5, 1, 0.8))
    parts += [pole([(x, side * 0.85, -0.12), (x + 0.04 * side, side * 0.88, tall)], [0.115, 0.095], "marsh_wood", 8, 1, 24 + index, 0.09) for index, (x, side, tall) in enumerate(tops)]
    parts += [remains.rope([(1.46 + 0.155 * np.cos(turn), -0.88 + 0.155 * np.sin(turn), 0.92 + 0.018 * turn) for turn in np.linspace(0, 12.5, 16)], 0.024, 1, 32), remains.rope([(1.60, -0.92, 1.12), (1.66, -0.96, 0.62), (1.60, -0.98, 0.10)], 0.022, 2, 33)]
    parts += [remains.skull((0.04, 0.88, 1.32), 0.31, (-6, 0, 15), True, 280, seed=34), *remains.candle((-1.49, -0.88, 1.15), 0.12, 0.036, 35), pole([(1.46, -0.88, 1.42), (1.10, -0.80, 1.52)], [0.026, 0.020], "iron", 5, seed=37), lathe([(0.035, 0.0), (0.060, -0.05), (0.075, -0.13), (0.115, -0.19), (0.095, -0.19), (0.0, -0.10)], "old_bronze", 9, (1.12, -0.80, 1.46), seed=38), pole([(1.12, -0.80, 1.38), (1.12, -0.80, 1.22)], [0.010, 0.024], "iron", 5, seed=39)]
    parts += remains.shrouded((-0.98, 0.30, 0.66), (0.10, -0.42, 0.62), 0.20, 40, "sacking", 300) + [coins((-1.12, 0.42, 0.57), 0.10, 0.03, 46, "hoard")]
    parts += [remains.rag(((x - 0.12, y, 0.40), (x + 0.12, y, 0.42)), 0.34, "weed", 50 + index, 4, 4, 0.02, ragged=0.6) for index, (x, y) in enumerate(((-0.86, -0.70), (0.52, -0.70), (1.26, -0.70)))]
    return Prop(parts, 1024, mud=0.4, moss=0.5, shade_reach=0.4)


def dead_reeds() -> Prop:
    """Dead reeds as tall as a man, grown through somebody who lay down here."""
    rng = np.random.default_rng(21)
    parts = [drift([(0, 0, 0.60, 0.46, 0.12), (0.28, -0.15, 0.36, 0.34, 0.09)], "mud", 5, 90, 0.10)]
    for index in range(24):
        turn, reach = 2.399 * index, 0.42 * np.sqrt((index + 0.5) / 24)
        x, y = reach * np.cos(turn) * 1.15, reach * np.sin(turn) * 0.85
        tall, away = rng.uniform(0.95, 1.55), rng.uniform(1.25, 1.55)
        top = np.array((x * away, y * away, tall))
        line = [(x, y, 0.0), (x * (1 + (away - 1) * 0.35), y * (1 + (away - 1) * 0.35), tall * 0.55), tuple(top)]
        parts.append(pole(line, [0.017, 0.014, 0.009], "thatch", 4, seed=30 + index))
        if index % 2 == 0:
            tip = top + np.array((x * 0.10, y * 0.10, 0.24))
            parts.append(pole([top, top + (tip - top) * 0.2, top + (tip - top) * 0.8, tip], [0.012, 0.040, 0.038, 0.006], "bark", 6, seed=60 + index, rough=0.08))
        else:
            # One long leaf, broken over.
            parts.append(panel([(-0.028, 0.0), (0.028, 0.0), (0.020, 0.34), (0.0, 0.62), (-0.018, 0.34)], 0.005, "dead_leaf", (x, y, tall * 0.32), turned((0, 0, float(np.degrees(turn)) + 90)) @ turned((62 + rng.uniform(-14, 14), 0, 0)), 90 + index).but(rounded=0.0))
    parts += [remains.skull((0.22, -0.40, 0.17), 0.27, (-18, 14, 12), True, 260, "old_bone", 130), *remains.ribs((-0.24, -0.26, 0.17), 0.40, (-74, 0, 70), 4, 131, "old_bone")]
    return Prop(parts, 1024, mud=0.6, moss=0.3, shade_reach=0.3)


def soul_lantern() -> Prop:
    """A crooked pole with somebody's soul caged at its arm, to show the ferry the way."""
    parts = [boulder((0, 0, 0.10), (0.36, 0.33, 0.22), "crag", 9, 150), pole([(0, 0, 0.0), (0.07, 0, 0.75), (0.10, 0, 1.42), (0.0, 0, 2.10), (-0.03, 0, 2.70)], [0.10, 0.085, 0.080, 0.066, 0.045], "marsh_wood", 8, 2, 10, 0.10), pole([(-0.02, 0, 2.52), (0.36, 0, 2.62), (0.72, 0, 2.86)], [0.062, 0.050, 0.034], "marsh_wood", 6, 1, 11, 0.08), pole([(0.03, 0, 2.02), (0.30, 0, 2.58)], [0.040, 0.034], "marsh_wood", 5, seed=12, rough=0.08)]
    parts += remains.chain([(0.66, 0, 2.82), (0.68, 0, 2.52)], 0.085, 13)
    parts += [lathe([(0.0, 0.10), (0.07, 0.04), (0.215, -0.04), (0.215, -0.075), (0.0, -0.075)], "iron", 8, (0.68, 0, 2.48), seed=14, smooth_skin=False), lathe([(0.0, 0.0), (0.205, 0.0), (0.205, -0.05), (0.06, -0.12), (0.0, -0.20)], "iron", 8, (0.68, 0, 1.96), seed=15, smooth_skin=False)]
    parts += [pole([(0.68 + 0.185 * np.cos(turn), 0.185 * np.sin(turn), 1.95), (0.68 + 0.215 * np.cos(turn), 0.215 * np.sin(turn), 2.18), (0.68 + 0.185 * np.cos(turn), 0.185 * np.sin(turn), 2.42)], [0.013] * 3, "iron", 4, seed=16 + index, ends=(False, False)) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 8, endpoint=False))]
    parts += [sculpted([ball((0, 0, 0.02), (0.125, 0.115, 0.155), CLAY, "soul"), limb([(0, 0, 0.10), (0.02, 0.01, 0.20), (-0.02, 0, 0.25)], [0.08, 0.04, 0.008], CLAY, "soul", melt=0.04), *[ball((side * 0.050, -0.105, 0.035), (0.034, 0.05, 0.030), CLAY, "hollow", cut=True) for side in (-1, 1)], ball((0, -0.105, -0.055), (0.040, 0.05, 0.055), CLAY, "hollow", cut=True)], 0.018, 260, (0.68, 0, 2.15), seed=26)]
    parts += [remains.skull((-0.10, -0.24, 0.36), 0.25, (-14, 0, -14), True, 260, seed=28), remains.lashing((0.10, 0, 1.36), (0, 0, 1), 0.095, 0.16, 29), remains.rag(((-0.12, -0.075, 1.72), (0.14, -0.080, 1.76)), 0.62, "black_cloth", 30, 5, 5, 0.03), *remains.claw((0.16, -0.16, 0.24), 0.20, (4, 14, 10), 0.8, 31)]
    return Prop(parts, 1024, mud=0.4, moss=0.4, shade_reach=0.35)


def ferry_hut() -> Prop:
    """The ferryman's hut on piles, a green light in its window; his savings lie under it, and nobody has dared."""
    wide, deep, floor, eave, ridge = 1.30, 1.10, 1.05, 2.92, 4.12
    parts = [pole([(x, y, -0.12), (x * 0.94, y * 0.94, floor)], [0.15, 0.12], "marsh_wood", 8, 1, 10 + index, 0.10) for index, (x, y) in enumerate((x, y) for x in (-1.36, 0.0, 1.36) for y in (-1.16, 1.12))]
    parts += [beam((-1.55, y, floor), (1.55, y, floor), 0.16, 0.18, "dark_wood", 18 + index, cuts=1) for index, y in enumerate((-1.12, 1.10))] + boards((-1.60, -1.42, floor + 0.12), (3.20, 0, 0), (0, 2.82, 0), 11, 0.06, "marsh_wood", 21, 0.08, 0.05, broken=(2, 8))
    base = floor + 0.14
    parts += planked((0, -deep, 0), FRONT, 2 * wide, base, eave, eave, 11, 40) + planked((0, deep, 0), (0, 1, 0), 2 * wide, base, eave, eave, 9, 60, "dark_wood")
    parts += [part for side in (-1, 1) for part in planked((side * wide, 0, 0), (side, 0, 0), 2 * deep, base, eave, ridge - 0.15, 9, 80 + side * 12, "dark_wood")]
    parts += [beam((x, y, base), (x, y, eave + 0.05), 0.15, 0.15, "marsh_wood", 110 + index, cuts=1) for index, (x, y) in enumerate((x, y) for x in (-wide, wide) for y in (-deep, deep))]
    parts += old_door(-0.60, -deep - 0.06, base, 0.74, 1.40, 120) + window(0.62, -deep - 0.05, 2.12, 130)
    for side in (-1, 1):
        parts += thatched(((-1.66, 0, ridge), (1.66, 0, ridge)) if side < 0 else ((1.66, 0, ridge), (-1.66, 0, ridge)), ((-1.70, side * 1.52, eave - 0.22), (1.70, side * 1.52, eave - 0.22)) if side < 0 else ((1.70, side * 1.52, eave - 0.22), (-1.70, side * 1.52, eave - 0.22)), 0.24, 4, 15, 140 + side, 0.12, 0.26, ((1, 11), (1, 12), (2, 11), (2, 12)) if side < 0 else ())
        parts += [verge((x, 0, ridge), (x, side * 1.52, eave - 0.22), 0.22, (0, side * 0.6, 0.8), 144 + side) for x in (-1.60, 1.60)]
    parts += [pole([(-1.75, 0, ridge + 0.03), (1.75, 0, ridge - 0.02)], [0.075, 0.075], "marsh_wood", 6, 1, 150, 0.10)] + [pole([(x - 0.18, side * -0.22, ridge - 0.16), (x + 0.18, side * 0.16, ridge + 0.24)], [0.028, 0.020], "marsh_wood", 5, seed=152 + index) for index, (x, side) in enumerate((x, side) for x in (-1.1, 0.0, 1.1) for side in (-1, 1))]
    parts += [beam((-1.08, y, z), (-0.12, y, z), 0.30, 0.07, "marsh_wood", 160 + index, (0, 0, 1), cuts=1) for index, (y, z) in enumerate(((-1.58, 0.84), (-1.80, 0.56), (-2.02, 0.28)))] + [beam((x, -1.40, 1.02), (x, -2.12, 0.05), 0.12, 0.06, "dark_wood", 164 + index, (1, 0, 0), cuts=1) for index, x in enumerate((-1.06, -0.14))]
    parts += [coins((0.62, -0.95, 0.0), 0.62, 0.42, 170, "hoard"), coins((0.20, -1.45, 0.0), 0.30, 0.10, 171, "hoard"), remains.skull((0.62, -1.42, 0.17), 0.26, (-16, 0, 20), True, 240, seed=172), remains.skull((-0.60, -deep - 0.16, 2.74), 0.28, (-6, 0, 0), False, 240, seed=173), *repainted(lantern((1.50, -1.36, 2.42), 174, 0.9), {"ember": "soul"}), pole([(1.30, -1.12, 2.56), (1.56, -1.42, 2.46)], [0.034, 0.026], "marsh_wood", 5, seed=178), *oar((-1.62, -1.42, 0.06), (-1.42, -1.16, 2.35), 180, "wood")]
    parts += [remains.rag(((1.36, -0.62, 2.40), (1.36, 0.42, 2.44)), 0.72, "sacking", 184, 9, 5, 0.12, out=(1, 0, 0)), *remains.chain([(0.02, -1.24, 1.08), (0.10, -1.30, 0.62), (0.05, -1.22, 0.20)], 0.12, 186)] + roots(np.random.default_rng(190), 5, 0.12, 0.9, 191, "marsh_wood", 0.10)
    return Prop(parts, 1024, crooked((0.015, -0.01), 0.10, (3.0, 4.2), 1.7, 0.05, 194), mud=0.5, moss=0.5, shade_reach=0.5)


def window(x: float, y: float, z: float, seed: int) -> list[Part]:
    """A window with a drowned light behind crossed bars."""
    made = [panel([(-0.30, -0.28), (0.30, -0.28), (0.30, 0.28), (-0.30, 0.28)], 0.03, "soul", (x, y, z), seed=seed)]
    made += [beam((x - 0.36, y - 0.03, z + side * 0.31), (x + 0.36, y - 0.03, z + side * 0.31), 0.09, 0.09, "marsh_wood", seed + 2 + side, cuts=0) for side in (-1, 1)] + [beam((x + side * 0.33, y - 0.03, z - 0.30), (x + side * 0.33, y - 0.03, z + 0.30), 0.08, 0.08, "marsh_wood", seed + 6 + side, cuts=0) for side in (-1, 1)]
    return made + [pole([(x + across, y - 0.035, z - 0.29), (x + across, y - 0.035, z + 0.29)], [0.014, 0.014], "iron", 4, seed=seed + 10 + index) for index, across in enumerate((-0.15, 0.0, 0.15))] + [pole([(x - 0.30, y - 0.035, z + 0.02), (x + 0.30, y - 0.035, z + 0.02)], [0.014, 0.014], "iron", 4, seed=seed + 14)]


SHAPES = {
    "grim_black_river": black_river,
    "grim_blood_river": blood_river,
    "grim_dead_reeds": dead_reeds,
    "grim_ferry": ferry,
    "grim_ferry_hut": ferry_hut,
    "grim_pier": pier,
    "grim_soul_lantern": soul_lantern,
}
