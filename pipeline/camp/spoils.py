"""What a band carries away from a battle: the chest it empties its pockets into, and the relics it comes back with, each small enough to come out of a pocket."""
import numpy as np

import remains
from forms import limb
from infernal.bits import CLAY, hand, mound, ring, rubble
from part import Part, Prop, lathe, moved, pole, sheet, turned
from sculpted import sculpted
from timber import beam, boards

HOOPS = (-0.40, 0.0, 0.40)
"""Where along the chest its iron hoops are, as shares of its width."""


def war_chest() -> Prop:
    """An iron-bound chest, its lock towards whoever looks at the band. Its lid is gone, as it would hide what falls in or who stands behind. Its floor is high, so that a little fills it."""
    wide, deep, high, thick, floor = 1.15, 0.74, 0.50, 0.045, 0.24
    parts = [part for seed, y in ((1, -deep / 2), (2, deep / 2)) for part in boards((-wide / 2, y, 0.05), (0, 0, high), (wide, 0, 0), 3, thick, "wood", seed, 0.006, 0.01)]
    parts += [part for seed, x in ((3, -wide / 2), (4, wide / 2)) for part in boards((x, -deep / 2, 0.05), (0, 0, high), (0, deep, 0), 3, thick, "wood", seed, 0.006, 0.01)]
    parts.append(beam((-wide / 2, 0, floor - 0.025), (wide / 2, 0, floor - 0.025), deep, 0.05, "dark_wood", 5, (0, 0, 1), cuts=0, bend=0))
    parts += [beam((x * wide, side * (deep / 2 + 0.035), 0.03), (x * wide, side * (deep / 2 + 0.035), high + 0.07), 0.075, 0.022, "iron", 10 + index + 2 * side, cuts=0) for side in (-1, 1) for index, x in enumerate(HOOPS)]
    for index, z in enumerate((0.07, high + 0.045)):
        parts.append(beam((-wide / 2 - 0.03, -deep / 2 - 0.03, z), (wide / 2 + 0.03, -deep / 2 - 0.03, z), 0.06, 0.02, "iron", 18 + index, cuts=0))
        parts += [beam((side * (wide / 2 + 0.03), -deep / 2, z), (side * (wide / 2 + 0.03), deep / 2, z), 0.06, 0.02, "iron", 21 + 3 * index + side, (side, 0, 0), cuts=0) for side in (-1, 1)]
    parts.append(beam((-0.075, -deep / 2 - 0.06, high * 0.80), (0.075, -deep / 2 - 0.06, high * 0.80), 0.18, 0.03, "bronze", 30, cuts=0, bend=0))
    return Prop(parts, 1024, mud=0.35, moss=0.0, shade_reach=0.4)


def toe_reliquary() -> Prop:
    """A toe under a crown of gilt, on a foot of its own, as cathedrals keep them."""
    parts = [
        lathe([(0.075, 0.0), (0.07, 0.015), (0.03, 0.03), (0.018, 0.055), (0.03, 0.075), (0.055, 0.09), (0.058, 0.105), (0.0, 0.105)], "gilt", 10, seed=1),
        lathe([(0.026, 0.10), (0.029, 0.13), (0.023, 0.155), (0.027, 0.18), (0.024, 0.20), (0.0, 0.212)], "bone", 8, seed=2),
        lathe([(0.050, 0.225), (0.052, 0.24), (0.030, 0.27), (0.012, 0.295), (0.016, 0.31), (0.0, 0.33)], "gilt", 10, seed=3),
    ]
    parts += [pole([(0.048 * np.cos(angle), 0.048 * np.sin(angle), 0.10), (0.048 * np.cos(angle), 0.048 * np.sin(angle), 0.23)], [0.006, 0.006], "gilt", 4, seed=4 + index) for index, angle in enumerate(np.linspace(0, 2 * np.pi, 5)[:-1] + 0.4)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def arm_reliquary() -> Prop:
    """An arm of silver with a gilt hand held up, as saints' arm bones are kept, the bone itself behind a little window in its sleeve."""
    parts = [
        lathe([(0.084, 0.0), (0.084, 0.018), (0.070, 0.026), (0.068, 0.042), (0.056, 0.050), (0.0, 0.050)], "gilt", 8, seed=1, smooth_skin=False),
        lathe([(0.050, 0.048), (0.053, 0.10), (0.050, 0.17), (0.045, 0.235)], "church_silver", 12, seed=2),
        lathe([(0.043, 0.230), (0.053, 0.236), (0.055, 0.252), (0.043, 0.258), (0.0, 0.258)], "gilt", 12, seed=3),
        *[ring((0, 0, high), radius, 0.005, paint="gilt", sides=14, seed=4 + index) for index, (high, radius) in enumerate(((0.064, 0.053), (0.216, 0.048)))],
        beam((0, -0.047, 0.084), (0, -0.046, 0.198), 0.044, 0.012, "pit", 6, cuts=0, bend=0, rough=0),
        remains.bone((0.004, -0.055, 0.090), (-0.004, -0.054, 0.192), 0.0085, 7),
    ]
    parts += [pole([(side * 0.024, -0.055, 0.080), (side * 0.024, -0.054, 0.202)], [0.005, 0.005], "gilt", 5, seed=8 + side) for side in (-1, 1)]
    parts += [pole([(-0.026, -0.054, high), (0.026, -0.054, high)], [0.005, 0.005], "gilt", 5, seed=11 + index) for index, high in enumerate((0.080, 0.202))]
    parts.append(sculpted([limb([(0, 0, 0.60), (0, 0, 0.72)], [0.072, 0.058], CLAY, "gilt"), *hand("gilt", 0.35)], 0.020, 460, (0, 0, -0.030), None, 0.46, 13))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def feather_reliquary() -> Prop:
    """The feather that an angel lost at the Annunciation, and that a parrot might know again, stood in a gilt foot."""
    long, wide, foot = 0.31, 0.050, 0.085
    up, across = np.linspace(0, 1, 13), np.linspace(-1, 1, 5)
    # Narrow at its quill, widest past its middle, round at its tip, and split where it has been handled.
    half = wide * np.interp(up, (0, 0.10, 0.30, 0.65, 0.88, 1.0), (0.10, 0.30, 0.80, 1.0, 0.72, 0.12))
    half[[5, 9]] *= 0.80
    lean = np.stack([0.075 * up**2.2, 0.030 * np.sin(np.pi * up), long * up], -1)
    surface = np.array([[middle + (side * out, -0.012 * abs(side) * out / wide, 0.35 * abs(side) * out) for side in across] for middle, out in zip(lean, half)], np.float32) + np.array((0, 0, foot - 0.01), np.float32)
    flat = np.array([[(side * out, long * high, 0.0) for side in across] for high, out in zip(up, half)], np.float32)
    parts: list[Part] = [sheet(surface, flat, "parrot_feather", seed=1).but(half=(wide, long, 1.0))]
    parts.append(pole([tuple(point + (0, -0.002, foot - 0.01)) for point in lean[::3]], [0.0045, 0.004, 0.0035, 0.0025, 0.001], "bone", 5, seed=2))
    parts.append(lathe([(0.062, 0.0), (0.060, 0.012), (0.026, 0.026), (0.014, 0.044), (0.024, 0.056), (0.014, 0.068), (0.022, 0.084), (0.018, 0.092), (0.0, 0.088)], "gilt", 10, seed=3))
    parts += [lathe([(0.007, 0.0), (0.005, 0.004), (0.0, 0.006)], "blood_glass", 6, (0.022 * np.cos(turn), 0.022 * np.sin(turn), 0.056), turned((90, 0, np.degrees(turn) + 90)), seed=4 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 5)[:-1] - np.pi / 2)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def coals_reliquary() -> Prop:
    """The coals a saint was roasted on, which never went out, in a gilt dish under a little gridiron like his."""
    wide, deep, high, bar = 0.25, 0.20, 0.090, 0.0065
    places = [(out * np.cos(turn), out * np.sin(turn), 0.066, 0.030) for out, count, first in ((0.0, 1, 0.0), (0.050, 5, 0.3), (0.100, 10, 0.1)) for turn in np.linspace(0, 2 * np.pi, count, endpoint=False) + first]
    parts: list[Part] = [
        lathe([(0.085, 0.022), (0.140, 0.040), (0.150, 0.058), (0.138, 0.056), (0.0, 0.044)], "gilt", 12, seed=1),
        *[lathe([(0.016, 0.0), (0.012, 0.018), (0.016, 0.034), (0.0, 0.036)], "gilt", 6, (0.095 * np.cos(turn), 0.095 * np.sin(turn), 0), seed=2 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 4)[:-1] + 0.5)],
        mound((0, 0, 0.046), 0.128, 0.016, "hot_coal", 5, rough=0.0),
        *rubble(places[::2], 30, "hot_coal"),
        *rubble(places[1::2], 50, "charred"),
    ]
    parts += [pole([(x * wide, -deep / 2, high), (x * wide, deep / 2, high)], [bar, bar], "iron", 5, seed=6 + index) for index, x in enumerate(np.linspace(-0.5, 0.5, 6))]
    parts += [pole([(-wide / 2 - 0.008, side * deep / 2, high), (wide / 2 + 0.008, side * deep / 2, high)], [bar * 1.2, bar * 1.2], "iron", 5, seed=14 + side) for side in (-1, 1)]
    parts += [pole([(x * wide / 2, y * deep / 2, high), (x * wide * 0.52, y * deep * 0.54, 0.0)], [bar, bar], "iron", 5, seed=17 + index) for index, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    parts += [pole([(wide / 2, 0, high), (wide / 2 + 0.10, 0, high + 0.012)], [bar * 1.2, bar], "iron", 5, seed=22), moved(ring((0, 0, 0), 0.018, 0.005, paint="iron", sides=9, seed=23), (wide / 2 + 0.118, 0, high + 0.014))]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def lead_cloak() -> Prop:
    """The cloak of a hypocrite in Hell, gilt without and lead within, rolled up and tied."""
    long, thick = 0.40, 0.085
    coils = [(turn, thick * (1 - 0.13 * turn / np.pi)) for turn in np.linspace(0, 4.4 * np.pi, 34)]
    surface = np.array([[(x, radius * np.cos(turn) * 1.12, thick + radius * np.sin(turn) * 0.86) for turn, radius in coils] for x in np.linspace(-long / 2, long / 2, 4)], np.float32)
    gone = np.array([radius for _, radius in coils]).cumsum() * (coils[1][0] - coils[0][0])
    flat = np.array([[(way, x, 0.0) for way in gone] for x in np.linspace(-long / 2, long / 2, 4)], np.float32)
    parts: list[Part] = [sheet(surface, flat, "gilt", seed=1)]
    parts += [lathe([(thick * 0.80, 0.0), (0.0, 0.004)], "iron", 12, (side * long * 0.47, 0, thick), turned((0, 90 * side, 0)), seed=3 + side) for side in (-1, 1)]
    ring = [(np.cos(angle) * thick * 1.20, thick + np.sin(angle) * thick * 0.95) for angle in np.linspace(0, 2 * np.pi, 13)]
    parts += [pole([(x, y, z) for y, z in ring], [0.010] * 13, "rope", 4, seed=6 + index) for index, x in enumerate((-0.11, 0.11))]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.1)


def ledger_page() -> Prop:
    """A leaf out of a devil's ledger, half rolled up, its seal of blood still on it."""
    wide, rolls = 0.24, 2.3 * np.pi
    roll = [(0.026 * (0.6 + 0.4 * turn / rolls) * np.cos(turn), 0.030 + 0.026 * (0.6 + 0.4 * turn / rolls) * np.sin(turn)) for turn in np.linspace(0, rolls, 14)]
    leaf = [*roll, *((y, 0.030 - 0.026 * min(1.0, (index + 1) / 2) + 0.02 * ((index + 1) / 5) ** 2) for index, y in enumerate(np.linspace(roll[-1][0] - 0.05, -0.26, 5)))]
    way = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(np.array(leaf), axis=0).T))])
    across = np.linspace(-wide / 2, wide / 2, 5)
    surface = np.array([[(x, y, z + 0.004 * np.cos(9 * x)) for y, z in leaf] for x in across], np.float32)
    flat = np.array([[(gone, x, 0.0) for gone in way] for x in across], np.float32)
    parts: list[Part] = [sheet(surface, flat, "parchment", seed=1).but(half=(float(way[-1]), wide / 2, 1.0))]
    parts += [lathe([(0.032, 0.0), (0.034, 0.008), (0.024, 0.014), (0.0, 0.012)], "gore", 9, (0.05, -0.19, 0.012), seed=2)]
    parts += [remains.rag(((0.035, -0.20, 0.014), (0.065, -0.20, 0.014)), 0.10, "red_cloth", 3, 2, 3, 0.0, (0, -0.10, 0.09), 0.1, 0.004).but(loose=None)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)
