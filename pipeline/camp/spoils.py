"""What a band carries away from a battle: the chest it empties its pockets into, and the relics it comes back with, each small enough to come out of a pocket."""
import numpy as np

import remains
from part import Part, Prop, lathe, pole, sheet, turned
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
