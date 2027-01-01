"""What a band fetches out of Hell to build its camp with: each as large as both arms can go round, as wide as the hands of whoever carries it are apart (`pipeline/handling/loot.py`), and plain to know from what is then built of it."""
import numpy as np

import remains
import things
from forms import limb
from infernal.bits import CLAY, ring
from part import Part, Prop, all_moved, larger, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import beam, boards

FRONT = (0, -1, 0)
SIDES = (-1, 1)


def cooks_cauldron() -> Prop:
    """A cook's iron pot with a ring at each side, the ladle and the last of the soup still in it, and a bone of somebody in that."""
    wide = 0.285
    parts = things.cauldron((0, 0, 0), wide, 1)
    lip = (0.34 + 1.27) * wide
    parts += [moved(ring((0, 0, 0), 0.046, 0.012, paint="iron", sides=9, seed=5 + side), (side * wide * 1.02, 0, lip - 0.10), turned((0, 90, 0))) for side in SIDES]
    parts += [pole([(0.05, 0.02, lip - 0.02), (0.16, 0.10, lip + 0.12), (0.22, 0.15, lip + 0.20)], [0.013, 0.012, 0.015], "pale_wood", 6, seed=8), remains.bone((-0.15, -0.02, lip - 0.005), (-0.05, 0.10, lip + 0.10), 0.018, 9)]
    return Prop(parts, 512, mud=0.0, moss=0.0, shade_reach=0.12)


def giants_jaw() -> Prop:
    """The lower jaw of a giant, whole but for two teeth, one of them made good in gold, with the pawnbroker's ticket tied to it."""
    half, high = 0.245, 0.29
    arch = [(half * np.sin(turn), 0.10 - 0.34 * np.cos(turn), 0.10) for turn in np.linspace(-np.pi / 2, np.pi / 2, 7)]
    bow = [limb([*arch[index : index + 2]], [0.070, 0.070], CLAY, "bone", melt=0.03) for index in range(len(arch) - 1)]
    risers = [limb([(side * half, 0.10, 0.10), (side * (half + 0.015), 0.22, 0.14), (side * (half + 0.018), 0.27, high)], [0.070, (0.048, 0.080), (0.036, 0.060)], CLAY, "bone", melt=0.05) for side in SIDES]
    parts: list[Part] = [sculpted([*bow, *risers, limb([(0, -0.25, 0.07), (0, -0.28, 0.03)], [0.06, 0.035], CLAY, "bone", melt=0.05)], 0.018, 560, seed=1)]
    for index, turn in enumerate(np.linspace(-1.45, 1.45, 11)):
        if index == 7:
            continue
        at = (half * np.sin(turn), 0.10 - 0.34 * np.cos(turn), 0.150)
        long, thick = (0.130, 0.034) if abs(turn) < 1.0 else (0.085, 0.042)
        parts.append(lathe([(thick, 0.0), (thick * 0.95, long * 0.7), (thick * 0.55, long), (0.0, long)], "gilt" if index == 3 else "bone", 6, at, turned((0, 0, float(np.degrees(turn)))), 10 + index, rough=0.05))
    parts += [pole([(half + 0.01, 0.0, 0.12), (half + 0.055, -0.03, 0.05)], [0.005, 0.004], "rope", 4, seed=30), panel([(-0.045, -0.065), (0.045, -0.065), (0.045, 0.0), (-0.045, 0.0)], 0.008, "parchment", (half + 0.055, -0.045, 0.06), turned((80, 0, 20)), 31)]
    return Prop(parts, 512, mud=0.02, moss=0.0, shade_reach=0.12)


def altarpiece() -> Prop:
    """A little altarpiece of three arches, a saint in each, its gilding half gone, with a pardoner's prices nailed over the one in the middle."""
    wide, deep, high, foot = 0.60, 0.13, 0.50, 0.10
    parts = [*boards((-wide / 2, deep / 2, 0.02), (wide, 0, 0), (0, 0, foot + high), 4, 0.016, "dark_wood", 1, 0.0, 0.02)]
    parts += [beam((-wide / 2 - 0.01, 0, level), (wide / 2 + 0.01, 0, level), deep + 0.03, thick, "gilt", 4 + index, (0, 0, 1), cuts=0, bend=0, rough=0.01) for index, (level, thick) in enumerate(((0.02, 0.04), (foot, 0.03), (foot + high, 0.035)))]
    parts += [beam((-wide / 2, -0.02, foot / 2 + 0.01), (wide / 2, -0.02, foot / 2 + 0.01), 0.05, deep * 0.8, "dark_wood", 7, FRONT, cuts=0, bend=0, rough=0)]
    thirds = (-0.195, 0.0, 0.195)
    parts += [beam((x, 0, foot), (x, 0, foot + high), 0.028, deep, "gilt", 8 + index, FRONT, cuts=0, bend=0, rough=0.01) for index, x in enumerate((-0.292, -0.098, 0.098, 0.292))]
    for index, x in enumerate(thirds):
        taller = 0.09 if index == 1 else 0.0
        parts.append(panel([(-0.09, 0), (0.09, 0), (0.09, high), (-0.09, high)], 0.012, "pit", (x, deep / 2 - 0.02, foot), turned((90, 0, 0)), 14 + index))
        parts.append(panel([(-0.097, 0.0), (0.0, 0.16 + taller), (0.097, 0.0)], 0.030, "gilt", (x, -deep / 2 + 0.01, foot + high + 0.01), turned((90, 0, 0)), 18 + index))
        parts.append(lathe([(0.018, 0.0), (0.010, 0.02), (0.014, 0.035), (0.0, 0.05)], "gilt", 6, (x, -deep / 2 + 0.01, foot + high + 0.155 + taller), seed=22 + index))
        parts += saint((x, 0.005, foot + 0.015), 0.38 + taller * 0.3, 26 + 5 * index, "red_cloth" if index == 1 else "cloth")
    parts += [panel([(-0.075, -0.20), (0.070, -0.21), (0.075, 0.0), (-0.070, 0.0)], 0.006, "parchment", (0.008, -deep / 2 - 0.016, foot + 0.24), turned((90, 3, 0)), 44), remains.nail((0.008, -deep / 2 - 0.02, foot + 0.225), FRONT, 0.011, 45)]
    return Prop(parts, 512, mud=0.0, moss=0.0, shade_reach=0.10)


def saint(at: tuple[float, float, float], high: float, seed: int, robe: str) -> list[Part]:
    """A carved saint with folded hands and a halo."""
    body = lathe([(0.060, 0.0), (0.052, 0.20), (0.040, 0.48), (0.058, 0.70), (0.050, 0.78), (0.018, 0.82), (0.0, 0.83)], robe, 8, seed=seed, rough=0.05)
    made = [body.but(points=(body.points * (1, 0.75, high)).astype(np.float32)), lathe([(0.0, 0.0), (0.026, 0.02), (0.028, 0.045), (0.0, 0.07)], "pale_wood", 7, (0, -0.008, high * 0.82), seed=seed + 1), lathe([(0.052, 0.0), (0.052, 0.006), (0.0, 0.006)], "gilt", 10, (0, 0.022, high * 0.82 + 0.036), turned((90, 0, 0)), seed=seed + 2)]
    return all_moved(made, at)


def ferrymans_bell() -> Prop:
    """The bell that the dead are called across with, bronze gone green with the river, and the wet rope it was rung by."""
    size = 0.66
    parts = all_moved([larger(part, size) for part in things.bell((0, 0, 0), 1.0, 1)], (0, 0, 0.76 * size))
    top = 0.76 * size + 0.05
    parts += [ring((0, 0, 0.25 * size), 0.335 * size, 0.012, paint="brass", sides=14, seed=6), ring((0, 0, 0.60 * size), 0.262 * size, 0.009, paint="brass", sides=14, seed=7), moved(ring((0, 0, 0), 0.040, 0.013, paint="iron", sides=9, seed=8), (0, 0, top + 0.02), turned((90, 0, 0)))]
    parts.append(pole([(0.0, -0.01, top + 0.05), (0.12, -0.10, top - 0.04), (0.21, -0.17, 0.22), (0.25, -0.20, 0.05), (0.18, -0.26, 0.015)], [0.012, 0.012, 0.012, 0.012, 0.016], "rope", 5, seed=9))
    return Prop(parts, 512, mud=0.03, moss=0.10, shade_reach=0.12)
