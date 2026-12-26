"""What is left standing, or open, where the dead were put."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, along, lathe, panel, pole, tube, turned
from sculpted import sculpted
from timber import beam, shingled
from walls import crooked, gothic

FRONT, BACK = (0, -1, 0), (0, 1, 0)
STONE = ("prop",)


def winged_skull(at: tuple[float, float, float], size: float, paint: str = "rock") -> list:
    """Forms of a skull between two wings, cut in relief on a stone that looks to the front."""
    x, y, z = at
    return [
        ball((x, y, z + 0.06 * size), (0.24 * size, 0.16 * size, 0.24 * size), STONE, paint, melt=0.02),
        ball((x, y - 0.02 * size, z - 0.15 * size), (0.15 * size, 0.13 * size, 0.14 * size), STONE, paint, melt=0.03),
        *[ball((x + side * 0.10 * size, y - 0.16 * size, z + 0.02 * size), (0.070 * size, 0.09 * size, 0.065 * size), STONE, "hollow", melt=0.01, cut=True) for side in (-1, 1)],
        ball((x, y - 0.17 * size, z - 0.09 * size), (0.035 * size, 0.06 * size, 0.05 * size), STONE, "hollow", melt=0.01, cut=True),
        *[limb([(x + side * 0.22 * size, y, z - 0.02 * size), (x + side * (0.50 + 0.06 * feather) * size, y - 0.02 * size, z + (0.16 - 0.13 * feather) * size), (x + side * (0.86 - 0.10 * feather) * size, y + 0.01 * size, z + (0.10 - 0.17 * feather) * size)], [0.05 * size, 0.065 * size, 0.025 * size], STONE, paint, melt=0.02) for side in (-1, 1) for feather in range(3)],
    ]


def tombstone() -> Prop:
    """A leaning headstone, and the earth before it broken open from below."""
    stone = [
        slab((0, 0.62, 0.52), (0.39, 0.085, 0.52), STONE, "rock", rounding=0.03),
        ball((0, 0.62, 1.00), (0.39, 0.085, 0.26), STONE, "rock", melt=0.02),
        slab((0, 0.62, 0.06), (0.47, 0.16, 0.12), STONE, "rock", rounding=0.03, melt=0.02),
        *winged_skull((0, 0.525, 0.92), 0.50),
        *[slab((0.02 * (row % 2), 0.525, 0.66 - row * 0.085), (0.25 - 0.04 * (row % 3), 0.020, 0.013), STONE, "hollow", rounding=0.006, cut=True) for row in range(5)],
        slab((0.36, 0.60, 1.20), (0.16, 0.2, 0.14), STONE, "rock", turned((0, 38, 0)), 0.02, melt=0.01, cut=True),
    ]
    tilt = turned((-9, 5, 4))
    earth = [
        ball((0, -0.22, -0.05), (0.46, 0.72, 0.25), STONE, "soil"),
        ball((-0.24, 0.10, 0.03), (0.20, 0.24, 0.17), STONE, "soil", melt=0.08),
        ball((0.26, -0.40, 0.02), (0.18, 0.26, 0.17), STONE, "soil", melt=0.08),
        ball((0.24, 0.16, 0.02), (0.15, 0.18, 0.13), STONE, "soil", melt=0.06),
        *[ball((np.cos(turn) * 0.27 + 0.02, np.sin(turn) * 0.40 - 0.22, 0.15), (0.085, 0.10, 0.075), STONE, "soil", melt=0.03) for turn in np.arange(7) * 0.9],
        ball((0.02, -0.22, 0.22), (0.21, 0.34, 0.20), STONE, "pit", melt=0.02, cut=True),
    ]
    parts = [sculpted(stone, 0.022, 620, (0, 0.05, 0), tilt, seed=1), sculpted(earth, 0.040, 240, seed=2)]
    parts += remains.claw((0.05, -0.34, 0.26), 0.30, (-8, 6, 14), 0.9, 3)
    parts += remains.claw((-0.13, -0.05, 0.16), 0.27, (18, -14, -30), 0.5, 5)
    parts += [beam((x, y, 0.03), (x2, y2, 0.05), 0.12, 0.13, "rock", index, (0, 0, 1), rough=0.12) for index, (x, y, x2, y2) in enumerate(((-0.46, 0.44, -0.46, -0.30), (0.46, 0.40, 0.47, -0.14), (-0.40, -0.90, 0.10, -0.92)))]
    parts += remains.candle((-0.30, 0.47, 0.16), 0.13, 0.028, 1) + remains.candle((0.31, 0.44, 0.16), 0.08, 0.028, 2) + remains.candle((0.22, 0.40, 0.15), 0.12, 0.024, 3)
    return Prop(parts, 512, mud=0.25, moss=0.45, shade_reach=0.3, stains=(Stain("blood", (0.05, -0.34, 0.30), (0.12, 0.12, 0.10)),))


COFFIN = ((-1.0, 0.20), (-0.52, 0.34), (1.0, 0.19))
"""How far a coffin's side is from its middle at its head, its shoulders and its foot, in metres."""


def coffin() -> Prop:
    """A cheap coffin forced open from inside, its lid thrown off and its owner sitting up in it."""
    outline = [(x, -wide) for x, wide in COFFIN] + [(x, wide) for x, wide in reversed(COFFIN)]
    parts = []
    for index, (start, end) in enumerate(zip(outline, outline[1:] + outline[:1])):
        out = np.cross((end[0] - start[0], end[1] - start[1], 0), (0, 0, 1))
        for row in range(2):
            z = 0.12 + row * 0.205
            broken = (index, row) == (0, 1)
            parts.append(beam((*start, z), (*(np.array(start) + (np.array(end) - start) * (0.7 if broken else 1)), z), 0.20, 0.035, "wood", index * 2 + row, tuple(out), 0.004, 0.05, 0, ("sawn", "broken" if broken else "sawn")))
        parts.append(beam((*start, 0.0), (*start, 0.44), 0.05, 0.05, "dark_wood", 20 + index, cuts=0))
    parts.append(panel(outline, 0.03, "black_cloth", (0, 0, 0.10), np.eye(3, dtype=np.float32), 30))
    parts += remains.ribs((-0.36, 0.0, 0.30), 0.46, (-62, 0, 90), 5, 3)
    parts.append(remains.skull((-0.66, 0.0, 0.47), 0.25, (-30, 0, 90), triangles=260))
    parts += remains.claw((-0.42, -0.30, 0.45), 0.21, (52, 8, -10), 1.0, 6) + remains.claw((-0.05, 0.30, 0.42), 0.21, (40, 10, 170), 1.0, 7)
    parts += [remains.bone((0.05, side * 0.07, 0.17), (0.50, side * 0.09, 0.19), 0.026, 8 + side) for side in (-1, 1)] + [remains.bone((0.52, side * 0.08, 0.18), (0.92, side * 0.06, 0.15), 0.022, 11 + side) for side in (-1, 1)]
    parts.append(remains.rag(((0.05, -0.28, 0.44), (0.62, -0.24, 0.44)), 0.34, "cloth", 9, 5, 4, 0.02, (0, -0.10, 0), fold=0.03))
    # The lid lies half on the ground before it, its nails still in it.
    lid_axes = along((0.995, -0.07, 0.02), (0.02, -0.52, 0.85))
    half_lid = [(x * 1.02, wide * 1.06) for x, wide in COFFIN]
    parts.append(panel([(x, -wide) for x, wide in half_lid] + [(x, wide) for x, wide in reversed(half_lid)], 0.035, "wood", (0.12, -0.56, 0.20), lid_axes, 40, 0.006))
    spot = np.array((0.12, -0.56, 0.20), np.float32)
    parts += [beam(spot + lid_axes @ (-0.72, 0, 0.025), spot + lid_axes @ (0.30, 0, 0.025), 0.07, 0.018, "iron", 41, tuple(lid_axes[:, 2]), 0.004, cuts=0), beam(spot + lid_axes @ (-0.42, -0.20, 0.028), spot + lid_axes @ (-0.42, 0.20, 0.028), 0.07, 0.018, "iron", 42, tuple(lid_axes[:, 2]), 0.004, cuts=0)]
    parts += [remains.nail(spot + lid_axes @ (x, y, 0.02), lid_axes[:, 2], 0.014, 50 + index) for index, (x, y) in enumerate(((-0.96, 0.14), (-0.96, -0.14), (-0.5, 0.31), (-0.5, -0.31), (0.3, 0.22), (0.3, -0.22), (0.95, 0.12), (0.95, -0.12)))]
    return Prop(parts, 512, mud=0.18, moss=0.35, shade_reach=0.25, stains=(Stain("blood", (-0.42, -0.36, 0.36), (0.14, 0.10, 0.20)),))


def fluted(foot: tuple[float, float, float], top: tuple[float, float, float], radius: float, seed: int, flutes: int = 12, rings: int = 5, broken: bool = True) -> Part:
    """A column's shaft, its flutes cut in, broken off unevenly at its top."""
    rng = np.random.default_rng(seed)
    first, last = np.array(foot, np.float32), np.array(top, np.float32)
    line = first + (last - first) * np.linspace(0, 1, rings)[:, None]
    angles = np.linspace(0, 2 * np.pi, flutes * 2, endpoint=False)
    deep = np.where(np.arange(flutes * 2) % 2, 0.88, 1.0)
    chips = 1 - 0.10 * (rng.uniform(0, 1, (rings, flutes * 2)) > 0.86)
    rounds = np.stack([np.cos(angles), np.sin(angles)], -1)[None] * (radius * (1 - 0.10 * np.linspace(0, 1, rings))[:, None] * deep * chips)[..., None]
    part = tube(line.astype(np.float32), rounds.astype(np.float32), "rock", np.broadcast_to(np.array((0.31, -0.95, 0.07)), line.shape), seed=seed, smooth_skin=False)
    if broken:
        points = part.points.copy()
        way = (last - first) / np.linalg.norm(last - first)
        slope = 0.55 * radius * np.cos(angles - 0.8) + rng.uniform(-0.28, 0.22, flutes * 2) * radius
        points[-flutes * 2 :] += way * slope[:, None]
        part = part.but(points=points.astype(np.float32))
    return part


def broken_column() -> Prop:
    """A column of something once holy, somebody left chained to it."""
    parts = [
        beam((-0.62, 0.25, 0.12), (0.62, 0.25, 0.10), 1.24, 0.26, "rock", 1, (0, 0, 1), 0, 0.05),
        beam((-0.48, 0.25, 0.32), (0.48, 0.25, 0.33), 0.96, 0.18, "rock", 2, (0, 0, 1), 0, 0.05),
        lathe([(0.47, 0.40), (0.50, 0.46), (0.47, 0.53), (0.40, 0.56), (0.42, 0.62), (0.37, 0.66)], "rock", 16, (0, 0.25, 0), seed=3, rough=0.02),
        fluted((0, 0.25, 0.60), (0.04, 0.27, 2.72), 0.37, 4),
        fluted((-0.92, -0.62, 0.30), (-0.12, -0.80, 0.33), 0.34, 6, rings=3),
    ]
    capital = [slab((0, 0, 0.22), (0.44, 0.44, 0.08), STONE, "rock", rounding=0.03), limb([(0, 0, -0.18), (0, 0, 0.0), (0, 0, 0.16)], [0.29, 0.31, 0.40], STONE, "rock", melt=0.02), *[limb([(np.cos(turn) * 0.30, np.sin(turn) * 0.30, -0.16), (np.cos(turn) * 0.38, np.sin(turn) * 0.38, 0.02), (np.cos(turn) * 0.47, np.sin(turn) * 0.47, 0.06)], [0.09, 0.08, 0.05], STONE, "rock", melt=0.03) for turn in np.arange(8) * np.pi / 4]]
    parts.append(sculpted(capital, 0.034, 420, (0.86, -0.42, 0.28), turned((62, 18, 30)), seed=7))
    parts += [sculpted([slab((0, 0, 0), size, STONE, "rock", turned(turn), 0.03)], 0.03, 60, at, seed=8 + index) for index, (at, size, turn) in enumerate((((0.35, -0.72, 0.08), (0.16, 0.12, 0.10), (10, 20, 30)), ((-0.95, 0.10, 0.08), (0.18, 0.13, 0.11), (-14, 12, 60)), ((0.92, 0.42, 0.07), (0.15, 0.14, 0.09), (20, -8, 12))))]
    parts += remains.ribs((0.0, -0.32, 1.42), 0.50, (10, 0, 4), 5, 12)
    parts.append(remains.skull((0.05, -0.37, 1.80), 0.26, (22, 12, 10), triangles=260))
    parts += [remains.bone((side * 0.14, -0.28, 1.13), (side * 0.20, -0.36, 0.72), 0.026, 14 + side) for side in (-1, 1)]
    parts += [part for side in (-1, 1) for part in (remains.bone((side * 0.18, -0.30, 1.62), (side * 0.36, -0.18, 1.92), 0.022, 16 + side), remains.bone((side * 0.36, -0.18, 1.92), (side * 0.30, -0.16, 2.26), 0.019, 18 + side))]
    parts += remains.claw((-0.30, -0.16, 2.26), 0.17, (0, -10, 0), 0, 20) + remains.claw((0.30, -0.16, 2.26), 0.17, (0, 12, 0), 0, 21)
    for high, drop in ((2.22, 0.04), (1.30, -0.05)):
        ring = [(np.cos(turn) * 0.42, 0.25 + np.sin(turn) * 0.42 - (0.12 if high < 2 else 0.05) * max(-np.sin(turn), 0), high + drop * np.cos(turn)) for turn in np.linspace(0, 2 * np.pi, 15)]
        parts += remains.chain(ring, 0.15, int(high * 100))
    parts += remains.candle((-0.42, -0.10, 0.41), 0.14, 0.03, 1) + remains.candle((0.38, -0.12, 0.41), 0.09, 0.03, 2)
    return Prop(parts, 1024, mud=0.35, moss=0.7, shade_reach=0.5, stains=(Stain("blood", (0.0, -0.10, 0.95), (0.24, 0.32, 0.55)), Stain("blood", (0, -0.2, 0.42), (0.3, 0.3, 0.06))))


def mausoleum() -> Prop:
    """A small house for the dead, whose door has been opened from inside; what burns in there is not a candle."""
    wide, deep, foot, high, top = 1.28, 1.22, 0.40, 2.55, 3.62
    front = -deep - 0.02
    parts = [beam((-1.78, 0, 0.10), (1.78, 0, 0.10), 3.55, 0.20, "masonry", 1, (0, 0, 1), 0, 0.02), beam((-1.60, 0.03, 0.29), (1.60, 0.03, 0.29), 3.20, 0.22, "rock", 2, (0, 0, 1), 0, 0.03, 2)]
    side_axes = {side: np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32) for side in (-1, 1)}
    parts += [panel([(-deep, foot), (deep, foot), (deep, high), (-deep, high)], 0.24, "masonry", (side * wide, 0, 0), side_axes[side], 3 + side) for side in (-1, 1)]
    gable = [(-wide, foot), (wide, foot), (wide, high), (0, top), (-wide, high)]
    parts += [panel(gable, 0.24, "masonry", (0, front, 0), None, 6), panel(gable, 0.24, "masonry", (0, deep, 0), np.stack([(-1, 0, 0), (0, 0, 1), (0, 1, 0)], -1).astype(np.float32), 7)]
    # The door: a black arch with a cold light in it, an iron leaf hanging open.
    parts += [panel(gothic(1.04, foot, 1.55, 2.20), 0.05, "pit", (0, front - 0.13, 0), None, 8), panel(gothic(0.84, foot, 1.42, 2.05), 0.03, "soul", (0.05, front - 0.16, 0), None, 9)]
    arch = gothic(1.20, foot, 1.55, 2.32, 5)[1:]
    ring = [(x, front - 0.20, z) for x, z in arch] + [(-0.60, front - 0.20, foot)]
    parts.append(pole(ring, [0.105] * len(ring), "rock", 5, seed=10, rough=0.12))
    leaf = np.stack([(0.52, -0.85, 0), (0, 0, 1), (-0.85, -0.52, 0)], -1).astype(np.float32)
    leaf[:, 2] = np.cross(leaf[:, 0], leaf[:, 1])
    parts.append(panel([(0, foot + 0.02), (0.52, foot + 0.02), (0.52, 1.50), (0.34, 1.92), (0.0, 2.16)], 0.045, "iron", (-0.50, front - 0.20, 0), leaf, 11, 0.006))
    hinge = np.array((-0.50, front - 0.20, 0), np.float32)
    parts += [beam(hinge + leaf @ (0.02, z, 0.035), hinge + leaf @ (0.50, z, 0.035), 0.07, 0.025, "iron", 12 + index, tuple(leaf[:, 2]), 0.004, cuts=0) for index, z in enumerate((0.72, 1.12, 1.52))]
    # Buttresses with spikes, and a skull above the door.
    for x in (-1, 1):
        for y in (-1, 1):
            parts += [beam((x * (wide + 0.10), y * (deep + 0.08), foot), (x * (wide + 0.06), y * (deep + 0.05), 2.62), 0.42, 0.42, "masonry_up", 20 + x + 3 * y, cuts=1, rough=0.03, narrow=0.86)]
            parts += [lathe([(0.27, 2.60), (0.23, 2.72), (0.12, 2.86), (0.05, 3.25), (0.0, 3.45)], "rock", 4, (x * (wide + 0.07), y * (deep + 0.06), 0), turned((0, 0, 45)), 30 + x + 3 * y, 0.04, False)]
    parts.append(sculpted(winged_skull((0, 0, 0), 1.0), 0.032, 520, (0, front - 0.15, 2.80), seed=40))
    for side in (-1, 1):
        # The roof runs from front to back, so its slopes face the sides; seen from outside, each one's left end comes first.
        ends = (side * -1.62, side * 1.62)
        parts += shingled(tuple((0, y, top + 0.16) for y in ends), tuple((side * (wide + 0.36), y, high - 0.12) for y in ends), 6, "slate", 50 + side, 0.055, 8, ((3, 2), (3, 3), (4, 2)) if side > 0 else ((1, 5),))
        parts.append(beam((0, side * 1.62, top + 0.08), (0, side * 1.62, top + 0.60), 0.07, 0.07, "iron", 56 + side, cuts=0, ends=("sawn", "sharp")))
    parts.append(beam((0, -1.66, top + 0.17), (0, 1.66, top + 0.14), 0.20, 0.13, "rock", 58, (0, 0, 1), cuts=2, rough=0.10))
    parts.append(beam((-0.15, -1.62, top + 0.40), (0.15, -1.62, top + 0.36), 0.06, 0.06, "iron", 59, cuts=0))
    parts += [remains.skull((x, front - 0.30, z), 0.24, (-6 + 9 * index, 0, 24 - 22 * index), index != 1, 180, seed=60 + index) for index, (x, z) in enumerate(((-0.95, 0.52), (-0.72, 0.50), (0.92, 0.52)))]
    parts += remains.candle((0.70, front - 0.32, 0.40), 0.16, 0.034, 1) + remains.candle((0.58, front - 0.24, 0.40), 0.10, 0.034, 2) + remains.candle((-0.50, front - 0.42, 0.40), 0.12, 0.034, 3)
    parts += remains.claw((-0.03, front - 0.38, 0.44), 0.26, (-70, 0, 6), 1.3, 70)
    return Prop(parts, 1024, crooked((0.012, 0.016), 0.10, (2.5, 3.7), 1.8, 0.035, 5), mud=0.35, moss=0.75, shade_reach=0.6, stains=(Stain("blood", (0.0, front - 0.35, 0.42), (0.35, 0.45, 0.06)), Stain("blood", (-0.35, front - 0.45, 1.2), (0.14, 0.2, 0.22))))
