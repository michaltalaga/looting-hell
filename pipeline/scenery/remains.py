"""What the damned leave about: skulls, bones, candles, chains, ropes, nails and prayers."""
from collections.abc import Sequence

import numpy as np

from forms import Clay, Form, ball, limb
from part import Part, Vector, all_moved, along, lathe, pole, sheet, turned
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


def beast_skull(at: Vector, size: float = 0.5, turn: Vector = (0, 0, 0), triangles: int = 420, seed: int = 0) -> list[Part]:
    """A horned ox's skull this tall, hung nose down, looking to the front."""
    forms = [
        ball((0, 0.02, 0.24), (0.20, 0.14, 0.18), BONES, "bone"),
        limb([(0, 0.0, 0.18), (0, -0.03, -0.12), (0, -0.05, -0.40)], [(0.17, 0.12), (0.115, 0.10), (0.095, 0.075)], BONES, "bone", melt=0.08),
        *[ball((side * 0.165, -0.07, 0.10), (0.06, 0.09, 0.065), BONES, "hollow", melt=0.015, cut=True) for side in (-1, 1)],
        *[ball((side * 0.040, -0.13, -0.36), (0.022, 0.05, 0.07), BONES, "hollow", melt=0.01, cut=True) for side in (-1, 1)],
        *[limb([(side * 0.12, 0.02, 0.30), (side * 0.34, 0.0, 0.32), (side * 0.52, -0.04, 0.44), (side * 0.55, -0.10, 0.62)], [0.055, 0.050, 0.034, 0.008], BONES, "horn", melt=0.03) for side in (-1, 1)],
    ]
    return [sculpted(forms, 0.022, triangles, at, turned(turn), size, seed)]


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


def rag(top: tuple[Vector, Vector], drop: float, paint: str = "cloth", seed: int = 0, columns: int = 6, rows: int = 5, sag: float = 0.1, blow: Vector = (0, 0, 0), ragged: float = 0.35, fold: float = 0.05, out: Vector = (0, -1, 0)) -> Part:
    """Torn cloth hung between two places: sagging between them, in folds, its hem in tatters; `blow` is how far its hem is carried off."""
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
    return sheet(surface, flat, paint, seed=seed)


def heap(parts: Sequence[Part], by: Vector, turn: Vector = (0, 0, 0)) -> list[Part]:
    return all_moved(parts, by, turned(turn))
