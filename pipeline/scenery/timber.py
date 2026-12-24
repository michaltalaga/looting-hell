"""Old woodwork: beams, planks, stakes and shingles, each hewn a little differently, bent, split or broken off."""
from collections.abc import Sequence

import numpy as np

from part import BOUNDLESS, Part, Vector, along, lathe, panel, sheet, tube

WOOD = "wood"


def beam(start: Vector, end: Vector, wide: float, thick: float, paint: str = WOOD, seed: int = 0, face: Vector = (0, -1, 0), bend: float = 0.012, rough: float = 0.07, cuts: int = 1, ends: tuple[str, str] = ("sawn", "sawn"), narrow: float = 1.0, **more: object) -> Part:
    """A hewn length of wood from one place to another: `wide` across the way it faces and `thick` through it. `bend` is how far it wanders off straight for each metre of it, `rough` how uneven its corners are as a share of its size, `narrow` how wide its far end is beside the near one. Its ends are `sawn`, `broken` or `sharp`."""
    first, last = np.array(start, np.float32), np.array(end, np.float32)
    length = float(np.linalg.norm(last - first))
    rng = np.random.default_rng(seed)
    axes = along(last - first, face)
    places = np.linspace(0, 1, cuts + 2)
    line = first + (last - first) * places[:, None]
    drift = rng.uniform(-1, 1, (len(places), 2)) * bend * length
    drift[[0, -1]] *= 0.25
    line = line + drift[:, :1] * axes[:, 1] + drift[:, 1:] * axes[:, 2]
    corners = np.array([(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]) * (wide, thick)
    size = 1 + (narrow - 1) * places
    rings = corners[None] * size[:, None, None] * (1 + rough * rng.uniform(-1, 1, (len(places), 4, 1)))
    part = tube(line.astype(np.float32), rings.astype(np.float32), paint, np.broadcast_to(axes[:, 2], line.shape), seed=seed, smooth_skin=False, **more)
    part = part.but(half=(length / 2, wide / 2, thick / 2), rounded=min(0.012, 0.22 * min(wide, thick)))
    return finished(part, ends, axes[:, 0], max(wide, thick), rng)


def finished(part: Part, ends: tuple[str, str], way: np.ndarray, size: float, rng: np.random.Generator) -> Part:
    """Breaks or sharpens a beam's ends: its last corners are pushed along it, or drawn together to a point."""
    points = part.points.copy()
    for corners, end, sign in ((slice(0, 4), ends[0], -1), (slice(-4, None), ends[1], 1)):
        if end == "broken":
            points[corners] += way * (sign * rng.uniform(-1.4, 0.9, (4, 1)) * size)
        elif end == "sharp":
            middle = points[corners].mean(0)
            points[corners] = middle + (points[corners] - middle) * 0.08 + way * sign * size * 1.5
    return part.but(points=points.astype(np.float32))


def boards(corner: Vector, across: Vector, up: Vector, count: int, thick: float = 0.03, paint: str = WOOD, seed: int = 0, uneven: float = 0.03, gap: float = 0.06, lost: Sequence[int] = (), broken: Sequence[int] = (), **more: object) -> list[Part]:
    """Planks side by side filling the square from `corner`, `across` it and `up` each plank's length. `gap` is the share of a plank's width left open beside it; those `lost` are missing, and those `broken` end early."""
    rng = np.random.default_rng(seed)
    start, side, tall = (np.array(way, np.float32) for way in (corner, across, up))
    out = np.cross(side, tall)
    out /= np.linalg.norm(out)
    each = side / count
    wide = float(np.linalg.norm(each))
    made = []
    for index in range(count):
        if index in lost:
            continue
        foot = start + each * (index + 0.5) - tall * rng.uniform(0, uneven)
        short = index in broken
        top = foot + tall * (rng.uniform(0.45, 0.8) if short else 1 + rng.uniform(-uneven, uneven))
        lean = each * rng.uniform(-0.05, 0.05)
        made.append(beam(foot - lean, top + lean, wide * (1 - gap * rng.uniform(0.3, 1.7)), thick * rng.uniform(0.8, 1.2), paint, seed * 131 + index, tuple(out), 0.004, 0.05, 0, ("sawn", "broken" if short else "sawn"), **more))
    return made


def shingled(ridge: tuple[Vector, Vector], eaves: tuple[Vector, Vector], rows: int, paint: str = "shingle", seed: int = 0, thick: float = 0.05, columns: int = 9, holes: Sequence[tuple[int, int]] = (), ragged: float = 0.35, **more: object) -> list[Part]:
    """One slope of a roof in overlapping rows of shingles, from its eaves up to its ridge; each row is one long strip with a ragged foot, its shingles painted on. `holes` are the (row, column) that have fallen in."""
    rng = np.random.default_rng(seed)
    top, foot = (np.array(line, np.float32) for line in (ridge, eaves))
    out = np.cross(foot[1] - foot[0], top[0] - foot[0])
    out /= np.linalg.norm(out)
    made = []
    for row in range(rows):
        low, high = row / rows, min((row + 1.25) / rows, 1.0)
        shares = np.linspace(0, 1, columns + 1)
        foot_line = (foot[0] + (foot[1] - foot[0]) * shares[:, None]) * (1 - low) + (top[0] + (top[1] - top[0]) * shares[:, None]) * low
        top_line = (foot[0] + (foot[1] - foot[0]) * shares[:, None]) * (1 - high) + (top[0] + (top[1] - top[0]) * shares[:, None]) * high
        fall = (foot_line - top_line) / np.linalg.norm(foot_line - top_line, axis=-1, keepdims=True)
        deep = float(np.linalg.norm(foot_line[0] - top_line[0]))
        foot_line = foot_line + fall * deep * ragged * rng.uniform(-0.45, 0.45, (columns + 1, 1)) + out * thick * rng.uniform(0.7, 1.9, (columns + 1, 1))
        grid = np.stack([top_line, foot_line, foot_line - out * thick * 0.9], 0)
        width = float(np.linalg.norm(foot[1] - foot[0]))
        flat = np.stack([np.stack([np.full(columns + 1, drop), shares * width, np.zeros(columns + 1)], -1) for drop in (0.0, deep, deep + thick)], 0)
        kept = np.array([[(row, column) not in holes for column in range(columns)]] * 2)
        made.append(sheet(grid.astype(np.float32), flat.astype(np.float32), paint, seed=seed * 97 + row, smooth_skin=False, kept=kept, half=(deep, BOUNDLESS, BOUNDLESS), **more))
    return made


def wheel(at: Vector, radius: float, axis: Vector, spokes: int = 8, thick: float = 0.08, seed: int = 0, broken: Sequence[int] = (), lost: Sequence[int] = ()) -> list[Part]:
    """A cart's wheel: a felloe for each two spokes, a hub, and iron round it. `broken` spokes end early and `lost` felloes are gone."""
    rng = np.random.default_rng(seed)
    middle, turn = np.array(at, np.float32), along(axis, (0, 0.2, 1))
    side, high = turn[:, 1], turn[:, 2]

    def rim(angle: float, reach: float) -> np.ndarray:
        return middle + reach * (np.cos(angle) * side + np.sin(angle) * high)

    made = []
    for index in range(spokes):
        angle = 2 * np.pi * index / spokes + rng.uniform(-0.03, 0.03)
        reach = radius * (rng.uniform(0.45, 0.65) if index in broken else 0.9)
        made.append(beam(rim(angle, radius * 0.1), rim(angle, reach), thick * 0.75, thick * 0.6, seed=seed + index, face=tuple(turn[:, 0]), cuts=0, ends=("sawn", "broken" if index in broken else "sawn")))
    step = 2 * np.pi / spokes
    for index in range(spokes):
        if index in lost:
            continue
        around = [rim(step * (index + share), radius * 0.93) for share in (0.0, 0.5, 1.0)]
        outward = [(place - middle) / np.linalg.norm(place - middle) for place in around]
        corners = np.array([(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]) * (thick, radius * 0.15)
        part = tube(np.array(around, np.float32), np.broadcast_to(corners, (3, 4, 2)).astype(np.float32), WOOD, np.array(outward), seed=seed + 40 + index, smooth_skin=False)
        made.append(part.but(half=(step * radius / 2, thick / 2, radius * 0.075), rounded=0.01))
    made.append(beam(middle - turn[:, 0] * thick * 1.1, middle + turn[:, 0] * thick * 1.1, radius * 0.3, radius * 0.3, "iron", seed + 80, tuple(high), 0, 0.05, 0))
    return made


def staves(profile: Sequence[tuple[float, float]], count: int, thick: float, paint: str = WOOD, seed: int = 0, lost: Sequence[int] = (), broken: Sequence[int] = ()) -> list[Part]:
    """A barrel's staves, side by side round an upright axis: its radius and height, from its foot up. Those `lost` are missing, and those `broken` end early."""
    rng = np.random.default_rng(seed)
    made = []
    for index in range(count):
        if index in lost:
            continue
        angle = 2 * np.pi * index / count
        out = np.array((np.cos(angle), np.sin(angle), 0))
        push, high = rng.uniform(-0.004, 0.006), rng.uniform(-0.012, 0.012)
        line = np.array([out * (radius + push) + (0, 0, z + high * (z > 0.1)) for radius, z in profile], np.float32)
        widths = np.array([2 * np.pi * radius / count * 0.965 for radius, _ in profile])
        if index in broken:
            kept = max(2, round(len(line) * rng.uniform(0.45, 0.65)))
            line, widths = line[:kept], widths[:kept]
        corners = np.array([(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)])
        rings = corners[None] * np.stack([widths, np.full(len(widths), thick)], -1)[:, None]
        part = tube(line, rings.astype(np.float32), paint, np.broadcast_to(out, line.shape), seed=seed * 61 + index, smooth_skin=False)
        part = part.but(half=(float(np.ptp(line[:, 2])) / 2, float(widths.max()) / 2, thick / 2), rounded=0.004)
        made.append(finished(part, ("sawn", "broken" if index in broken else "sawn"), np.array((0, 0, 1)), float(widths[-1]) * 0.8, rng))
    return made


def lid(at: Vector, radius: float, thick: float, count: int = 4, turn: np.ndarray | None = None, paint: str = WOOD, seed: int = 0, sides: int = 14) -> list[Part]:
    """A round lid of planks, lying flat until it is turned."""
    axes = np.eye(3, dtype=np.float32) if turn is None else turn
    made = []
    edges = np.linspace(-radius, radius, count + 1)
    for index, (low, high) in enumerate(zip(edges[:-1], edges[1:])):
        gap = 0.012 * radius / 0.25
        ys = np.linspace(low + gap / 2, high - gap / 2, max(3, sides // count + 1))
        reach = np.sqrt(np.maximum(radius**2 - ys**2, (0.12 * radius) ** 2))
        outline = [(x, y) for x, y in zip(reach, ys)] + [(-x, y) for x, y in zip(reach[::-1], ys[::-1])]
        middle = (low + high) / 2
        made.append(panel([(x, y - middle) for x, y in outline], thick, paint, np.array(at, np.float32) + axes @ np.array((0, middle, 0), np.float32), axes, seed * 17 + index, rounded=0.004))
    return made


def band(radius: float, at: Vector, wide: float = 0.05, thick: float = 0.008, turn: np.ndarray | None = None, sides: int = 14, seed: int = 0) -> Part:
    """An iron hoop round something upright."""
    return lathe([(radius, -wide / 2), (radius + thick, -wide / 2 + thick / 2), (radius + thick, wide / 2 - thick / 2), (radius, wide / 2)], "iron", sides, at, turn, seed, 0.006, smooth_skin=False)
