"""What the damned leave about: skulls, bones, candles, chains, ropes, nails and prayers."""
from collections.abc import Sequence

import numpy as np

from forms import ball, limb, smooth, unit
from part import Loose, Part, Vector, all_moved, along, larger, lathe, moved, pole, sheet, turned
from sculpted import sculpted

BONES = ("prop",)


def skull(at: Vector, size: float = 0.22, turn: Vector = (0, 0, 0), jaw: bool = True, triangles: int = 260, paint: str = "bone", seed: int = 0) -> Part:
    """A man's skull this tall, looking to the front (-y) before it is turned, its middle at `at`."""
    forms = [
        ball((0, 0.10, 0.16), (0.36, 0.44, 0.35), BONES, paint),
        ball((0, -0.17, -0.06), (0.25, 0.20, 0.26), BONES, paint, melt=0.10),
        *[ball((side * 0.21, -0.22, -0.06), (0.10, 0.12, 0.08), BONES, paint, melt=0.07) for side in (-1, 1)],
        limb([(-0.25, -0.26, 0.13), (0, -0.33, 0.10), (0.25, -0.26, 0.13)], [0.05, 0.05, 0.05], BONES, paint, melt=0.06),
        *[ball((side * 0.145, -0.34, 0.01), (0.105, 0.13, 0.095), BONES, "hollow", melt=0.02, cut=True) for side in (-1, 1)],
        ball((0, -0.39, -0.12), (0.055, 0.10, 0.085), BONES, "hollow", melt=0.01, cut=True),
        *[ball((side * 0.36, -0.10, -0.03), (0.09, 0.16, 0.16), BONES, paint, melt=0.05, cut=True) for side in (-1, 1)],
    ]
    if jaw:
        forms += [
            limb([(-0.23, 0.0, -0.18), (-0.20, -0.16, -0.41), (0, -0.31, -0.46), (0.20, -0.16, -0.41), (0.23, 0.0, -0.18)], [0.05, 0.065, 0.085, 0.065, 0.05], BONES, paint, melt=0.03),
            limb([(-0.13, -0.30, -0.305), (0, -0.365, -0.305), (0.13, -0.30, -0.305)], [0.022, 0.022, 0.022], BONES, "hollow", melt=0.01, cut=True),
        ]
    return sculpted(forms, 0.035, triangles, at, turned(turn), size, seed)


def beast_skull(at: Vector, size: float = 0.5, turn: Vector = (0, 0, 0), triangles: int = 420, seed: int = 0, paint: str = "bone") -> list[Part]:
    """An old billy goat's skull this tall from its brow to its teeth, hung nose down, looking to the front: ridged horns, a rim of bone round each eye, and one long hole where its nose was."""
    forms = [
        ball((0, 0.05, 0.27), (0.17, 0.16, 0.17), BONES, paint),
        ball((0, -0.05, 0.19), (0.165, 0.09, 0.13), BONES, paint, melt=0.06),
        limb([(0, -0.02, 0.16), (0, -0.045, -0.06), (0, -0.06, -0.26), (0, -0.045, -0.44)], [(0.15, 0.11), (0.115, 0.095), (0.078, 0.068), (0.070, 0.046)], BONES, paint, melt=0.07),
        *[ball((side * 0.165, -0.055, 0.135), (0.082, 0.085, 0.092), BONES, paint, melt=0.035) for side in (-1, 1)],
        *[limb([(side * 0.185, -0.03, 0.06), (side * 0.135, -0.055, -0.07), (side * 0.085, -0.05, -0.20)], [0.036, 0.034, 0.018], BONES, paint, melt=0.035) for side in (-1, 1)],
        *[ball((side * 0.182, -0.120, 0.135), (0.062, 0.095, 0.070), BONES, "hollow", melt=0.006, cut=True, lined=True) for side in (-1, 1)],
        ball((0, -0.135, -0.315), (0.040, 0.062, 0.105), BONES, "hollow", melt=0.006, cut=True, lined=True),
        limb([(0, -0.120, -0.15), (0, -0.135, -0.235), (0, -0.130, -0.285)], [0.034, 0.024, 0.008], BONES, paint, melt=0.008),
        *[limb([(side * 0.082, 0.0, -0.10), (side * 0.070, 0.0, -0.26)], [0.030, 0.026], BONES, paint, melt=0.012) for side in (-1, 1)],
    ]
    # The horns are half of what tells it from afar, so they are turned like posts, with their ridges, and not cut from the clay.
    line = [(0.075, 0.01, 0.34), (0.125, 0.02, 0.50), (0.225, 0.06, 0.68), (0.37, 0.12, 0.80), (0.53, 0.16, 0.83), (0.66, 0.15, 0.75)]
    thick = [0.066, 0.064, 0.056, 0.045, 0.030, 0.006]
    horns = [_ridged([(side * x, y, z) for x, y, z in line], thick, seed + 2 + side) for side in (-1, 1)]
    return [sculpted(forms, 0.016, triangles, at, turned(turn), size, seed), *(moved(larger(horn, size), at, turned(turn)) for horn in horns)]


def _ridged(points: Sequence[Vector], thick: Sequence[float], seed: int, ridges: int = 8, sides: int = 6) -> Part:
    """A horn along a line, swollen at every ridge, the last of it smooth."""
    path, girth = smooth(np.array(points, np.float32), 8), smooth(np.array(thick, np.float32)[:, None], 8)[:, 0]
    picked = np.linspace(0, len(path) - 1, ridges * 2 + 1).round().astype(int)
    swell = np.array([1.10 if place % 2 == 0 and place < ridges * 2 - 3 else 0.90 for place in range(len(picked))])
    return pole(path[picked], girth[picked] * swell, "goat_horn", sides, seed=seed, rough=0.05)


def bone(start: Vector, end: Vector, thick: float = 0.018, seed: int = 0) -> Part:
    """A long bone with a knuckle at each end."""
    first, last = np.array(start, np.float32), np.array(end, np.float32)
    along_it = last - first
    return pole([first, first + along_it * 0.12, first + along_it * 0.5, first + along_it * 0.88, last], [thick * 1.5, thick * 1.1, thick * 0.8, thick * 1.1, thick * 1.6], "bone", 5, seed=seed, rough=0.12)


def candle(at: Vector, tall: float = 0.14, thick: float = 0.022, seed: int = 0) -> list[Part]:
    """A candle run down onto what it stands on, alight."""
    x, y, z = at
    return [
        lathe([(thick * 2.1, z), (thick * 1.25, z + tall * 0.14), (thick * 1.05, z + tall * 0.6), (thick * 0.95, z + tall), (0, z + tall * 0.97)], "wax", 6, (x, y, 0), seed=seed, rough=0.14),
        lathe([(0, z + tall * 0.98), (thick * 0.55, z + tall + thick * 1.0), (0, z + tall + thick * 3.4)], "flame", 4, (x, y, 0), seed=seed),
    ]


def rope(points: Sequence[Vector], thick: float = 0.014, rounds: int = 3, seed: int = 0, paint: str = "rope", sides: int = 4) -> Part:
    return pole(points, [thick] * len(points), paint, sides, rounds, seed, ends=(True, True))


def lashing(at: Vector, way: Vector, radius: float, wide: float = 0.08, seed: int = 0, sides: int = 6) -> Part:
    """Rope wound round a post at a place, `way` along the post."""
    middle, ahead = np.array(at, np.float32), np.array(way, np.float32) / np.linalg.norm(way)
    return pole([middle - ahead * wide / 2, middle, middle + ahead * wide / 2], [radius * 1.02, radius * 1.12, radius * 1.02], "lashing", sides, seed=seed, rough=0.05)


def chain(points: Sequence[Vector], link: float = 0.075, seed: int = 0, paint: str = "iron") -> list[Part]:
    """Links along a line, every other one on its side."""
    line = np.array(points, np.float32)
    lengths = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=-1))])
    count = max(2, round(float(lengths[-1]) / link))
    made = []
    for index in range(count):
        near, far = (np.array([np.interp(lengths[-1] * share, lengths, line[:, axis]) for axis in range(3)]) for share in ((index - 0.12) / count, (index + 1.12) / count))
        turn = along(far - near, (0, -1, 0))
        side = turn[:, 1 if index % 2 else 2]
        middle, long = (near + far) / 2, float(np.linalg.norm(far - near)) / 2
        ring = [middle + turn[:, 0] * long * a + side * link * 0.30 * b for a, b in ((-1, 0), (-0.55, 1), (0.55, 1), (1, 0), (0.55, -1), (-0.55, -1), (-1, 0))]
        made.append(pole(ring, [link * 0.11] * len(ring), paint, 3, seed=seed + index, ends=(False, False)))
    return made


def shackle(at: Vector, radius: float = 0.05, thick: float = 0.012, turn: Vector = (0, 0, 0), seed: int = 0, paint: str = "iron") -> list[Part]:
    """An iron band lying round what goes up through `at`, before it is turned, with the ring a chain hangs it by, at its right."""
    angles = np.linspace(0, 2 * np.pi, 9)
    band = pole([(radius * np.cos(angle), radius * np.sin(angle), 0) for angle in angles], [thick] * 9, paint, 4, seed=seed, rough=0.10, ends=(False, False))
    ring = pole([(radius + thick * 1.8 + thick * 1.8 * np.cos(angle), 0, thick * 1.8 * np.sin(angle)) for angle in np.linspace(0, 2 * np.pi, 6)], [thick * 0.55] * 6, paint, 3, seed=seed + 1, ends=(False, False))
    return [moved(part, at, turned(turn)) for part in (band, ring)]


def nail(at: Vector, out: Vector, size: float = 0.02, seed: int = 0) -> Part:
    """A big hand-forged nail's head."""
    middle, way = np.array(at, np.float32), np.array(out, np.float32) / np.linalg.norm(out)
    return pole([middle, middle + way * size * 0.5, middle + way * size * 0.9], [size, size * 0.85, size * 0.05], "iron", 5, seed=seed, rough=0.15, ends=(False, False))


def parchment(at: Vector, out: Vector, wide: float = 0.16, tall: float = 0.28, seed: int = 0, paint: str = "parchment", curl: float = 0.25) -> list[Part]:
    """A prayer nailed up by its head, its foot curling away from the wall; `out` is the way the wall looks."""
    rng = np.random.default_rng(seed)
    turn = along((0, 0, -1), out)
    flat = np.array([[(tall * down, wide * side, 0.0) for side in (-0.5, 0.0, 0.5)] for down in (0.0, 0.4, 0.75, 1.0)], np.float32)
    flat[-1, :, 0] += rng.uniform(-0.18, 0.08, 3) * tall
    flat[:, :, 1] += rng.uniform(-0.04, 0.04, (4, 3)) * wide
    bent = flat.copy()
    share = flat[..., 0] / tall
    bent[..., 2] = 0.012 + curl * tall * np.clip(share, 0, None) ** 2.2 * rng.uniform(0.4, 1.0) + 0.02 * np.abs(flat[..., 1] / wide)
    lean = np.radians(rng.uniform(-8, 8))
    bent[..., :2] = np.stack([bent[..., 0] * np.cos(lean) - bent[..., 1] * np.sin(lean), bent[..., 0] * np.sin(lean) + bent[..., 1] * np.cos(lean)], -1)
    page = sheet(np.array(at, np.float32) + bent @ turn.T, flat, paint, seed=seed)
    return [page.but(half=(tall / 2, wide / 2, 1.0)), nail(np.array(at) + turn @ np.array((0.02, 0, 0.012)), out, 0.016, seed)]


def rag(top: tuple[Vector, Vector], drop: float, paint: str = "cloth", seed: int = 0, columns: int = 6, rows: int = 5, sag: float = 0.1, blow: Vector = (0, 0, 0), ragged: float = 0.35, fold: float = 0.05, out: Vector = (0, -1, 0), streams: bool = False) -> Part:
    """Torn cloth hung between two places: sagging between them, in folds, its hem in tatters; `blow` is how far its hem is carried off, `out` the way off what it hangs on. One that `streams` is held by its side at the first place, as a flag on a pole is, and not by its top."""
    rng = np.random.default_rng(seed)
    first, last = (np.array(place, np.float32) for place in top)
    wide = float(np.linalg.norm(last - first))
    outward, carried = np.array(out, np.float32), np.array(blow, np.float32)
    shares = np.linspace(0, 1, columns + 1)
    tears = rng.uniform(-ragged, 0.12, columns + 1)
    phase = rng.uniform(0, 6)
    surface, flat = np.zeros((rows + 1, columns + 1, 3), np.float32), np.zeros((rows + 1, columns + 1, 3), np.float32)
    for row, column in np.ndindex(rows + 1, columns + 1):
        share, down = shares[column], row / rows
        length = drop * down * (1 + tears[column] * down)
        wave = np.sin(share * columns * 2.1 + phase + down) * fold * (0.35 + 0.65 * down)
        hang = 4 * share * (1 - share) * sag * (1 - 0.5 * down)
        surface[row, column] = first + (last - first) * share + np.array((0, 0, -1)) * (length + hang) + outward * wave + carried * down**1.6
        flat[row, column] = (length, share * wide, 0)
    loose = Loose(flat[..., 1 if streams else 0].ravel(), level(last - first) if streams else off(last - first, outward), streams)
    return sheet(surface, flat, paint, seed=seed, loose=loose)


def level(way: np.ndarray) -> np.ndarray:
    """A way laid level, one long."""
    return np.array(unit((way[0], way[1], 0)), np.float32)


def off(edge: np.ndarray, out: np.ndarray) -> np.ndarray:
    """The level way straight off an edge, on the side of `out`."""
    across = level(np.array((edge[1], -edge[0], 0)))
    return across if np.dot(across, out) >= 0 else -across


def heap(parts: Sequence[Part], by: Vector, turn: Vector = (0, 0, 0)) -> list[Part]:
    return all_moved(parts, by, turned(turn))


def ribs(at: Vector, size: float = 0.42, turn: Vector = (0, 0, 0), pairs: int = 5, seed: int = 0, paint: str = "bone") -> list[Part]:
    """A ribcage on its spine, this tall, its middle at `at`, looking to the front before it is turned."""
    rng = np.random.default_rng(seed)
    parts = [pole([(0, 0.13, 0.56), (0, 0.19, 0.2), (0, 0.18, -0.15), (0, 0.12, -0.55)], [0.05, 0.055, 0.055, 0.06], paint, 4, 1, seed, rough=0.25)]
    for pair in range(pairs):
        share = pair / (pairs - 1)
        high, wide, deep = 0.40 - 0.62 * share, 0.27 + 0.13 * np.sin(np.pi * (0.25 + 0.6 * share)), 0.24 + 0.05 * share
        for side in (-1, 1):
            reach = 0.55 if rng.uniform() < 0.18 else 1.0
            line = [(side * 0.03, 0.17, high + 0.05), (side * wide * 0.85, 0.12, high + 0.02), (side * wide, -0.06, high - 0.07), (side * wide * 0.62, -deep, high - 0.14), (side * 0.05, -deep * 1.08, high - 0.13)]
            parts.append(pole(line[: 5 if reach == 1 else 3], [0.030, 0.034, 0.032, 0.028, 0.022][: 5 if reach == 1 else 3], paint, 3, 1, seed + pair * 2 + side, ends=(False, False)))
    return [moved(larger(part, size), at, turned(turn)) for part in parts]


def claw(at: Vector, size: float = 0.2, turn: Vector = (0, 0, 0), arm: float = 1.2, seed: int = 0, paint: str = "bone", grip: float = 1.0) -> list[Part]:
    """A dead hand reaching up, bone by bone, on this much of its forearm (in hands); its wrist at `at`, its palm to the front before it is turned. `grip` is how far its fingers are closed: 0 is a flat hand."""
    rng = np.random.default_rng(seed)
    parts = [sculpted([ball((0, 0.0, 0.045), (0.125, 0.058, 0.075), BONES, paint), ball((0.02, 0.0, 0.10), (0.115, 0.050, 0.045), BONES, paint, melt=0.03)], 0.03, 44)]
    for index, (foot, knuckle, out, long) in enumerate(((-0.080, -0.155, -0.06, 0.40), (-0.030, -0.054, -0.02, 0.48), (0.025, 0.052, 0.02, 0.51), (0.075, 0.155, 0.06, 0.44))):
        parts.append(_finger((foot, 0, 0.11), (knuckle, -0.015, 0.40 - 0.6 * abs(knuckle) ** 1.5), out, long, grip * rng.uniform(0.55, 1.35), 0.036, paint, seed + index))
    parts.append(_finger((0.10, -0.01, 0.07), (0.215, -0.07, 0.20), 0.42, 0.30, grip * 0.6, 0.038, paint, seed + 5))
    if arm:
        # The two bones of a forearm: thick at the wrist, apart in the middle.
        parts += [pole([(side * 0.062, 0, 0.03), (side * 0.066, 0, -0.06), (side * 0.095, 0, -arm * 0.45), (side * 0.070, 0, -arm * 0.88), (side * 0.060, 0, -arm)], [0.056, 0.040, 0.030, 0.040, 0.056 if side < 0 else 0.044], paint, 5, seed=seed + 7 + side, rough=0.10) for side in (-1, 1)]
    return [moved(larger(part, size), at, turned(turn)) for part in parts]


def _finger(foot: Vector, knuckle: Vector, out: float, long: float, bend: float, thick: float, paint: str, seed: int) -> Part:
    """One finger from the wrist to its tip: the bone within the palm, then three, each thin in its middle and thick where it meets the next, closing towards the front."""
    points, radii = [np.array(foot, np.float32)], [thick]
    points += [(points[0] + np.array(knuckle, np.float32)) / 2, np.array(knuckle, np.float32)]
    radii += [thick * 0.72, thick * 1.45]
    down = 0.12
    for share, closing in ((0.44, 0.42), (0.32, 0.62), (0.24, 0.45)):
        down += closing * bend
        way = np.array((out * np.cos(down), -np.sin(down), np.cos(down)), np.float32)
        last = points[-1]
        points += [last + way * long * share * 0.5, last + way * long * share]
        radii += [thick * 0.68, thick * (1.22 if share > 0.24 else 0.30)]
    return pole(points, radii, paint, 4, seed=seed, rough=0.12)


def shrouded(head: Vector, feet: Vector, thick: float = 0.20, seed: int = 0, paint: str = "cloth", triangles: int = 260) -> list[Part]:
    """Somebody wound in a filthy sheet and tied with rope, from head to feet."""
    first, last = np.array(head, np.float32), np.array(feet, np.float32)
    long = float(np.linalg.norm(last - first))
    turn = along(last - first, (0, 0, 1))
    wide = np.array((0, 1, 0), np.float32)
    body = limb(
        [(0, 0, 0), (0.10 * long, 0, 0.01), (0.17 * long, 0, 0), (0.27 * long, 0, 0.02), (0.50 * long, 0, 0), (0.80 * long, 0, 0), (0.95 * long, 0, 0.05), (long, 0, 0.09)],
        [(thick * 0.42, thick * 0.45), (thick * 0.58, thick * 0.62), (thick * 0.50, thick * 0.48), (thick * 1.25, thick * 0.72), (thick * 0.98, thick * 0.66), (thick * 0.62, thick * 0.48), (thick * 0.52, thick * 0.60), (thick * 0.36, thick * 0.55)],
        BONES,
        paint,
        wide,
    )
    parts = [sculpted([body], 0.034, triangles, first, turn, 1.0, seed)]
    for share, broad in ((0.175, 0.56), (0.42, 1.12), (0.63, 0.92), (0.88, 0.62)):
        ring = [first + turn @ np.array((share * long + 0.02 * np.sin(angle * 2), np.cos(angle) * thick * broad * 1.03, np.sin(angle) * thick * max(broad * 0.70, 0.52))) for angle in np.linspace(0, 2 * np.pi, 9)]
        parts.append(pole(ring, [0.013] * 9, "rope", 3, seed=seed + int(share * 100), ends=(False, False)))
    return parts


def cage(at: tuple[float, float, float], tall: float, wide: float, seed: int) -> list[Part]:
    """A gibbet cage hung by its top at a place, somebody still in it."""
    x, y, z = at
    parts = []
    for index, turn in enumerate(np.arange(7) * 2 * np.pi / 7):
        out = np.array((np.cos(turn), np.sin(turn), 0)) * wide / 2
        parts.append(pole([(x, y, z), out * 0.75 + (x, y, z - tall * 0.12), out + (x, y, z - tall * 0.42), out * 0.95 + (x, y, z - tall * 0.80), out * 0.45 + (x, y, z - tall)], [0.018] * 5, "iron", 4, seed=seed + index, ends=(False, False)))
    for share, radius in ((0.14, 0.40), (0.42, 0.51), (0.78, 0.49), (0.98, 0.26)):
        parts.append(pole([(x + np.cos(turn) * wide * radius, y + np.sin(turn) * wide * radius, z - tall * share) for turn in np.linspace(0, 2 * np.pi, 9)], [0.017] * 9, "iron", 4, seed=seed + 10, ends=(False, False)))
    parts.append(lathe([(wide * 0.36, z - tall * 0.93), (0.0, z - tall * 0.93)], "dark_wood", 7, (x, y, 0), seed=seed + 12))
    parts += ribs((x, y + 0.02, z - tall * 0.52), tall * 0.34, (14, 0, 10), 5, seed + 13)
    parts.append(skull((x + 0.02, y - 0.10, z - tall * 0.27), 0.24, (22, 10, 12), True, 200, seed=seed + 14))
    parts += [bone((x + side * 0.08, y, z - tall * 0.70), (x + side * 0.16, y - 0.18, z - tall * 0.78), 0.024, seed + 15 + side) for side in (-1, 1)]
    parts += claw((x - 0.12, y - wide * 0.52, z - tall * 0.50), 0.18, (30, 0, 0), 1.4, seed + 18)
    parts += chain([(x, y, z + 0.42), (x, y, z)], 0.10, seed + 19)
    return parts
