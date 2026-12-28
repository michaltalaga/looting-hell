"""What people kept, sat on and worked at: barrels, crates, tables, chairs and tools."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, along, larger, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import band, beam, boards, lid, staves

CLAY = ("prop",)
FRONT = (0, -1, 0)
BARREL = ((0.235, 0.0), (0.284, 0.22), (0.300, 0.45), (0.284, 0.68), (0.235, 0.90))
"""A barrel's radius at each height, in metres."""
STAVES = 14
"""How many staves a barrel has."""


def round_at(high: float) -> float:
    """How wide a barrel is at a height."""
    radii, heights = zip(*BARREL)
    return float(np.interp(high, heights, radii))


def cleaver(at: tuple[float, float, float], turn: np.ndarray, seed: int = 0) -> list[Part]:
    """A butcher's cleaver, its blade's edge down its own -y, `at` the middle of the edge."""
    axes, spot = turn, np.array(at, np.float32)
    blade = panel([(-0.10, 0.0), (0.12, 0.0), (0.13, 0.10), (-0.12, 0.11)], 0.010, "iron", spot, axes, seed, 0.002)
    return [blade, beam(spot + axes @ (-0.11, 0.085, 0), spot + axes @ (-0.27, 0.095, 0), 0.034, 0.028, "dark_wood", seed + 1, tuple(axes[:, 2]), cuts=0)]


def barrel() -> Prop:
    """A barrel burst at one stave and leaking blood, its lid pushed off something that looks out."""
    parts = staves(BARREL, STAVES, 0.030, "wood", 3, broken=(9,))
    # A hoop's corners lie over the joints between staves, where these stand out furthest.
    between = 180 / STAVES
    snug = 1 / np.cos(np.radians(between))
    parts += [band((round_at(high) + 0.018) * snug, (0, 0, high), 0.055, 0.010, turned(tilt) @ turned((0, 0, between)), STAVES, index) for index, (high, tilt) in enumerate(((0.12, (0, 0, 0)), (0.31, (2, 1, 0)), (0.61, (0, 0, 0)), (0.80, (-5, 4, 0))))]
    parts.append(lathe([(0.25, 0.80), (0.0, 0.80)], "meat", 12, seed=5, rough=0.03))
    parts.append(lathe([(0.25, 0.1), (0.27, 0.45), (0.25, 0.78)], "pit", 12, seed=5))
    parts += lid((0.10, 0.13, 0.925), 0.235, 0.030, 4, turned((9, -13, 32)), "dark_wood", 4)
    parts.append(remains.skull((-0.07, -0.10, 0.88), 0.21, (-26, 8, -12), jaw=False, triangles=200))
    parts.append(remains.bone((-0.21, 0.02, 0.83), (-0.12, 0.13, 1.02), 0.016, 6))
    parts += [remains.nail((np.cos(angle) * (round_at(high) + 0.026), np.sin(angle) * (round_at(high) + 0.026), high), (np.cos(angle), np.sin(angle), 0), 0.011, index) for index, (angle, high) in enumerate(((-1.9, 0.12), (-1.2, 0.31), (-1.75, 0.61), (0.6, 0.61), (2.4, 0.31)))]
    return Prop(parts, 512, mud=0.22, moss=0.25, shade_reach=0.2, stains=(Stain("blood", (-0.10, -0.24, 0.80), (0.10, 0.12, 0.30)), Stain("blood", (0.08, -0.26, 0.28), (0.12, 0.12, 0.34))))


def chest(at: tuple[float, float, float], turn: float, seed: int, wide: float = 0.80, open_lid: bool = False, paint: str = "wood", gold: str = "gilt") -> list[Part]:
    """An iron-bound strongbox; open, it shows gold."""
    deep, high = wide * 0.55, wide * 0.42
    made = [beam((-wide / 2, 0, high / 2 + 0.03), (wide / 2, 0, high / 2 + 0.03), high, deep, paint, seed, cuts=0, bend=0, rough=0.02)]
    made += [beam((x * wide, -deep / 2 - 0.008, 0.02), (x * wide, -deep / 2 - 0.008, high + 0.04), 0.06, 0.02, "iron", seed + 1 + index, cuts=0) for index, x in enumerate((-0.36, 0.0, 0.36))]
    made.append(beam((-0.05, -deep / 2 - 0.03, high * 0.75), (0.05, -deep / 2 - 0.03, high * 0.75), 0.13, 0.03, "bronze", seed + 5, cuts=0, bend=0))
    arch = [(deep / 2 * np.cos(angle), 0.55 * deep / 2 * np.sin(angle)) for angle in np.linspace(0, np.pi, 6)]
    top = panel(arch, wide, paint, (0, 0, 0), np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], -1).astype(np.float32), seed + 6)
    if open_lid:
        made.append(moved(top, (0, deep * 0.52, high + deep * 0.42), turned((-105, 0, 0))))
        made.append(sculpted([slab((0, 0, 0), (wide * 0.44, deep * 0.42, 0.03), CLAY, gold, rounding=0.02), *[ball((x * wide, y * deep, 0.03), (0.10, 0.07, 0.05), CLAY, gold, melt=0.03) for x, y in ((-0.2, 0.1), (0.1, -0.1), (0.28, 0.15))]], 0.03, 160, (0, 0, high + 0.03), seed=seed + 7))
    else:
        made.append(moved(top, (0, 0, high + 0.05)))
        over = [np.array((0, y * 1.03, high + 0.055 + z * 1.06)) for y, z in arch]
        made += [beam((x * wide, *one[1:]), (x * wide, *other[1:]), 0.06, 0.016, "iron", seed + 8 + index, tuple(np.cross(other - one, (1, 0, 0))), cuts=0, bend=0) for x in (-0.36, 0.36) for index, (one, other) in enumerate(zip(over, over[1:]))]
    return all_moved(made, at, turned((0, 0, turn)))


def strongbox() -> Prop:
    """A strongbox small enough to be carried off on somebody's back, though it takes a strong one: chained shut, with a ring at each end."""
    wide = 0.56
    deep, high = wide * 0.55, wide * 0.42
    parts = chest((0, 0, 0), 0, 60, wide, paint="dark_wood")
    parts += [part for side in (-1, 1) for part in remains.shackle((side * (wide / 2 + 0.025), 0, high * 0.62), 0.045, 0.011, (0, 0, 90), 70 + side)]
    parts += remains.chain([(-0.12, -deep / 2 - 0.03, 0.02), (-0.10, -deep / 2 - 0.045, high * 0.55), (0.09, -deep / 2 - 0.05, high * 0.40), (0.12, -deep / 2 - 0.03, high + 0.05)], 0.055, 74)
    parts += [remains.nail((x * wide, -deep / 2 - 0.02, z), FRONT, 0.012, 80 + index) for index, (x, z) in enumerate((x, z) for x in (-0.36, 0.36) for z in (0.05, high - 0.01))]
    return Prop(parts, 512, mud=0.25, moss=0.0, shade_reach=0.15)


def reliquary() -> Prop:
    """A saint's little house of gilt, as churches keep them: arches along its front, and what is left of the saint behind them."""
    wide, deep, foot, eaves, ridge = 0.46, 0.25, 0.10, 0.31, 0.46
    parts = [beam((-wide / 2 - 0.03, 0, foot - 0.02), (wide / 2 + 0.03, 0, foot - 0.02), deep + 0.06, 0.045, "gilt", 1, (0, 0, 1), cuts=0, bend=0, rough=0.02)]
    parts += [lathe([(0.030, 0.0), (0.036, 0.02), (0.020, 0.045), (0.028, 0.08), (0.0, 0.08)], "gilt", 8, (x * wide * 0.44, y * deep * 0.42, 0), seed=2 + index) for index, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    parts.append(beam((-wide / 2, 0.02, (foot + eaves) / 2), (wide / 2, 0.02, (foot + eaves) / 2), eaves - foot, deep - 0.04, "pit", 7, cuts=0, bend=0, rough=0))
    parts.append(beam((-wide / 2, deep / 2, (foot + eaves) / 2), (wide / 2, deep / 2, (foot + eaves) / 2), eaves - foot, 0.02, "gilt", 8, (0, 1, 0), cuts=0, bend=0, rough=0))
    parts += [beam((side * wide / 2, 0, foot), (side * wide / 2, 0, eaves), deep, 0.02, "gilt", 9 + side, (side, 0, 0), cuts=0, bend=0, rough=0) for side in (-1, 1)]
    parts += [pole([(x, -deep / 2 + 0.005, foot), (x, -deep / 2 + 0.005, eaves)], [0.013, 0.013], "gilt", 6, seed=12 + index) for index, x in enumerate(np.linspace(-0.5, 0.5, 4) * (wide - 0.03))]
    parts.append(beam((-wide / 2 - 0.01, -deep / 2, eaves - 0.012), (wide / 2 + 0.01, -deep / 2, eaves - 0.012), 0.05, 0.025, "gilt", 17, cuts=0, bend=0, rough=0.02))
    parts += [remains.bone((-0.17, -0.115, foot + 0.03), (-0.13, -0.115, eaves - 0.05), 0.017, 18), remains.skull((0.0, -0.075, foot + 0.085), 0.13, (0, 0, 0), jaw=False, triangles=180), remains.bone((0.13, -0.115, eaves - 0.05), (0.17, -0.115, foot + 0.03), 0.017, 19)]
    gable = [(-deep / 2, 0.0), (deep / 2, 0.0), (0.0, ridge - eaves - 0.01)]
    across = np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], -1).astype(np.float32)
    parts.append(panel(gable, wide, "gilt", (0, 0, eaves), across, 20))
    slope = np.array((0, deep / 2 + 0.02, eaves - ridge), np.float32)
    parts += [part for side in (-1, 1) for part in boards((-side * (wide / 2 + 0.03), side * (deep / 2 + 0.02), eaves), (side * (wide + 0.06), 0, 0), (0, -side * slope[1], -slope[2]), 5, 0.012, "gilt", 22 + side, 0.0, 0.03)]
    parts.append(pole([(-wide / 2 - 0.03, 0, ridge), (wide / 2 + 0.03, 0, ridge)], [0.014, 0.014], "gilt", 6, seed=26))
    parts += [lathe([(0.010, 0.0), (0.012, 0.02), (0.022, 0.04), (0.012, 0.065), (0.0, 0.085)], "gilt", 7, (x * wide, 0, ridge), seed=27 + index) for index, x in enumerate((-0.5, 0.0, 0.5))]
    parts += [ball_of_glass((x, -deep / 2 - 0.012, eaves - 0.012), 40 + index) for index, x in enumerate((-0.14, 0.0, 0.14))]
    # As wide as the hands of whoever carries it are apart (`pipeline/handling/loot.py`).
    return Prop([larger(part, 1.17) for part in parts], 512, mud=0.08, moss=0.0, shade_reach=0.12)


def ball_of_glass(at: tuple[float, float, float], seed: int) -> Part:
    """A red stone set in metal, facing the front."""
    return lathe([(0.016, 0.0), (0.012, 0.008), (0.0, 0.011)], "blood_glass", 7, at, turned((90, 0, 0)), seed)


def crate() -> Prop:
    """A crate nailed and strapped shut, not well enough: a side is stove in, and what it held was bones."""
    half, post = 0.36, 0.085
    parts = [beam((0, 0, 0.05), (0, 0, 0.72), 0.60, 0.60, "pit", 1, bend=0, rough=0, cuts=0)]
    parts += [beam((x * half, y * half, 0), (x * half, y * half, 0.78), post, post, "dark_wood", 2 + index, cuts=0) for index, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    sides = (((-half, -half, 0.03), (2 * half, 0, 0), 11), ((half, -half, 0.03), (0, 2 * half, 0), 12), ((half, half, 0.03), (-2 * half, 0, 0), 13), ((-half, half, 0.03), (0, -2 * half, 0), 14))
    for corner, across, seed in sides:
        way = np.array(across, np.float32)
        rng = np.random.default_rng(seed)
        out = np.cross(way, (0, 0, 1)) / np.linalg.norm(way)
        for row in range(4):
            foot = np.array(corner, np.float32) + out * 0.012 + (0, 0, 0.09 + row * 0.185)
            short = seed == 11 and row == 2
            far = foot + way * (0.34 if short else 1) + (0, 0, rng.uniform(-0.012, 0.012))
            parts.append(beam(foot, far, 0.155 * rng.uniform(0.92, 1.05), 0.028, "wood", seed * 9 + row, tuple(out), 0.004, 0.06, 0, ("sawn", "broken" if short else "sawn")))
        low, high = np.array(corner, np.float32) + out * 0.036 + (0, 0, 0.09), np.array(corner, np.float32) + way + out * 0.036 + (0, 0, 0.66)
        if seed != 11:
            parts.append(beam(low, high, 0.085, 0.024, "pale_wood", seed + 70, tuple(out), 0.004, 0.06, 0))
    parts += boards((-half - 0.04, half + 0.05, 0.765), (2 * half + 0.08, 0, 0), (0, -2 * half - 0.10, 0), 5, 0.028, "wood", 31, 0.03, 0.10, broken=(1,))
    for x in (-0.24, 0.24):
        parts += [beam((x, side * (half + 0.045), 0.02), (x, side * (half + 0.045), 0.79), 0.045, 0.010, "iron", 40, (0, side, 0), 0.004, 0.04, 0) for side in (-1, 1)]
        parts.append(beam((x, -half - 0.05, 0.788), (x, half + 0.05, 0.788), 0.045, 0.010, "iron", 42, (0, 0, 1), 0.004, 0.04, 0))
    parts += remains.parchment((0.09, -half - 0.03, 0.36), FRONT, 0.17, 0.24, 7)
    parts += [remains.skull((-0.03, -0.29, 0.545), 0.19, (-6, -18, 10), jaw=False, triangles=180), remains.bone((0.05, -0.30, 0.50), (0.24, -0.44, 0.43), 0.017, 8), remains.bone((-0.12, -0.36, 0.03), (0.13, -0.42, 0.02), 0.017, 9)]
    parts += [remains.nail((x, -half - 0.03, z), FRONT, 0.012, index) for index, (x, z) in enumerate(((-0.33, 0.09), (0.33, 0.10), (-0.33, 0.28), (0.33, 0.27), (0.33, 0.65), (-0.33, 0.65)))]
    return Prop(parts, 512, mud=0.20, moss=0.2, shade_reach=0.2, stains=(Stain("blood", (0.05, -0.38, 0.40), (0.24, 0.10, 0.22)),))


def table() -> Prop:
    """A table that has been used for butchering, and not of beasts alone."""
    parts = boards((-0.80, -0.44, 0.765), (0, 0.88, 0), (1.60, 0, 0), 4, 0.065, "wood", 1, 0.02, 0.05)
    parts = [part.but(rounded=0.008) for part in parts]
    for x in (-0.60, 0.60):
        parts += [beam((x + 0.02, side * 0.40, 0), (x, -side * 0.24, 0.74), 0.10, 0.075, "dark_wood", 10 + side + int(x * 10), (1, 0, 0)) for side in (-1, 1)]
        parts.append(beam((x, -0.40, 0.71), (x, 0.40, 0.71), 0.09, 0.06, "dark_wood", 20 + int(x * 10), (0, 0, 1), cuts=0))
    parts.append(beam((-0.74, 0, 0.33), (0.74, 0, 0.35), 0.10, 0.05, "dark_wood", 25))
    joint = [limb([(-0.20, 0, 0), (-0.02, 0.02, 0.02), (0.16, 0, 0)], [(0.055, 0.045), (0.105, 0.085), (0.085, 0.07)], ("prop",), "meat"), limb([(-0.34, -0.01, 0.0), (-0.18, 0, 0)], [0.020, 0.018], ("prop",), "bone", melt=0.01), ball((-0.35, -0.01, 0.0), (0.030, 0.034, 0.028), ("prop",), "bone", melt=0.01)]
    parts.append(sculpted(joint, 0.013, 220, (-0.18, -0.08, 0.86), turned((0, 0, 24)), 1.0, 3))
    parts += cleaver((0.28, -0.10, 0.785), along((0.92, 0.35, 0.10), (0.35, -0.92, 0.12)), 30)
    parts += remains.candle((0.62, 0.24, 0.797), 0.10, 0.024, 4)
    parts.append(remains.skull((0.44, 0.27, 0.885), 0.19, (-4, 0, -28), triangles=220))
    parts.append(remains.rope([(-0.66, -0.10, 0.80), (-0.70, -0.44, 0.81), (-0.70, -0.48, 0.62), (-0.68, -0.47, 0.42)], 0.012, 2, 6))
    parts += [remains.nail((x, y, 0.798), (0, 0, 1), 0.013, index) for index, (x, y) in enumerate((x, y) for x in (-0.6, 0.6) for y in (-0.33, -0.11, 0.11, 0.33) if (x, y) != (0.6, 0.33))]
    return Prop(parts, 512, mud=0.18, moss=0.0, shade_reach=0.25, stains=(Stain("blood", (-0.14, -0.10, 0.80), (0.44, 0.30, 0.14)), Stain("blood", (-0.05, -0.45, 0.62), (0.28, 0.12, 0.34)), Stain("blood", (0.28, -0.1, 0.8), (0.14, 0.14, 0.06))))


def chair() -> Prop:
    """A chair for questions: iron at its wrists and spikes along its back."""
    parts = boards((-0.23, 0.21, 0.455), (0.46, 0, 0), (0, -0.44, 0), 3, 0.045, "wood", 1, 0.03, 0.07)
    parts += [beam((x * 0.225, -0.20, 0), (x * 0.205, -0.18, 0.45), 0.060, 0.060, "dark_wood", 5 + x, narrow=1.1) for x in (-1, 1)]
    parts += [beam((x * 0.215, 0.23, 0), (x * 0.205, 0.215, 0.90 + 0.02 * x), 0.062, 0.055, "dark_wood", 8 + x, bend=0.02, cuts=2, ends=("sawn", "sharp"), narrow=0.8) for x in (-1, 1)]
    parts += [beam((-0.20, 0.215, z), (0.20, 0.215, z + tilt), wide, 0.030, "wood", 12 + index, cuts=0, ends=("sawn", end)) for index, (z, tilt, wide, end) in enumerate(((0.56, 0.0, 0.07, "sawn"), (0.70, 0.02, 0.10, "sawn"), (0.85, -0.05, 0.09, "sawn")))]
    parts += [beam((x * 0.21, -0.18, 0.20), (x * 0.21, 0.22, 0.22), 0.045, 0.035, "dark_wood", 20 + x, (x, 0, 0), cuts=0) for x in (-1, 1)]
    parts.append(beam((-0.21, 0.0, 0.21), (0.21, 0.0, 0.21), 0.045, 0.035, "dark_wood", 23, cuts=0))
    parts += [pole([(x, 0.20, z), (x, 0.155, z), (x, 0.115, z)], [0.013, 0.010, 0.001], "iron", 4, seed=30 + index, ends=(False, False)) for index, (x, z) in enumerate((x, z) for z in (0.70, 0.835) for x in (-0.12, 0.0, 0.12))]
    parts += [part for x in (-1, 1) for part in remains.chain([(x * 0.21, -0.17, 0.46), (x * 0.265, -0.20, 0.36), (x * 0.25, -0.22, 0.20 + 0.05 * x)], 0.062, 40 + x)]
    parts += [band(0.045, (x * 0.24, -0.225, 0.155 + 0.05 * x), 0.035, 0.008, turned((70, x * 20, 0)), 8, 44) for x in (-1, 1)]
    return Prop(parts, 512, mud=0.16, moss=0.0, shade_reach=0.18, stains=(Stain("blood", (0.02, 0.0, 0.48), (0.17, 0.20, 0.12)), Stain("blood", (0.0, 0.2, 0.74), (0.13, 0.1, 0.16)), Stain("blood", (0.03, -0.22, 0.36), (0.12, 0.08, 0.18))))
