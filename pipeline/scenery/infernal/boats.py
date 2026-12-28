"""Hulls: the ferry over Acheron, wrecks, rowing boats."""
from collections.abc import Sequence

import numpy as np

from part import Part, Vector, pole, tube


def strake(points: np.ndarray, outs: np.ndarray, wide: np.ndarray, thick: float, paint: str, seed: int) -> Part:
    """A plank bent along a hull, as wide at each place as it has to be there; `outs` is the way it looks at each."""
    corners = np.array([(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)], np.float32)
    rings = corners[None] * np.stack([wide, np.full(len(wide), thick)], -1)[:, None].astype(np.float32)
    long = float(np.linalg.norm(np.diff(points, axis=0), axis=-1).sum())
    return tube(points.astype(np.float32), rings.astype(np.float32), paint, outs.astype(np.float32), seed=seed, smooth_skin=False).but(half=(long / 2, float(wide.mean()) / 2, thick / 2), rounded=0.008)


def hull(stations: Sequence[tuple[float, float, float, float]], rows: int, paint: str, seed: int, thick: float = 0.035, lost: Sequence[tuple[int, int]] = (), full: float = 0.7, ends: dict[tuple[int, int], tuple[int, int]] | None = None) -> list[Part]:
    """The planks of both sides. A station is how far along (x) it is, half its width at the gunwale, and the heights of its keel and of its gunwale; `full` is how round its belly is, `lost` which (side, row) planks are gone, and `ends` from which station to which some of them still reach."""
    places = np.array(stations, np.float32)
    made = []

    def at(station: np.ndarray, share: float, side: int) -> np.ndarray:
        x, wide, keel, top = station
        return np.array((x, side * wide * np.sin(share * np.pi / 2) ** full, keel + (top - keel) * (1 - np.cos(share * np.pi / 2)) ** 0.85), np.float32)

    for side in (-1, 1):
        for row in range(rows):
            if (side, row) in lost:
                continue
            first, last = (ends or {}).get((side, row), (0, len(places)))
            low = np.array([at(each, row / rows, side) for each in places[first:last]])
            high = np.array([at(each, (row + 1) / rows, side) for each in places[first:last]])
            along_it = np.gradient((low + high) / 2, axis=0)
            outs = np.cross(along_it, high - low) * -side
            outs /= np.maximum(np.linalg.norm(outs, axis=-1, keepdims=True), 1e-6)
            outs = np.where(outs[:, 1:2] * side + 0.001 * -outs[:, 2:3] < 0, -outs, outs)
            wide = np.linalg.norm(high - low, axis=-1) * 1.06
            made.append(strake((low + high) / 2, outs, wide, thick, paint, seed + row + (side > 0) * rows))
    return made


def gunwale(stations: Sequence[tuple[float, float, float, float]], thick: float, paint: str, seed: int) -> list[Part]:
    """The rail along the top of both sides."""
    return [pole([(x, side * wide, top + thick * 0.4) for x, wide, _, top in stations], [thick] * len(stations), paint, 5, seed=seed + side, rough=0.06) for side in (-1, 1)]


def frame(x: float, wide: float, keel: float, top: float, thick: float, paint: str, seed: int, sides: tuple[int, ...] = (-1, 1), reach: float = 1.0, full: float = 0.7) -> list[Part]:
    """A ship's rib, from its keel up both sides as far as it still `reach`es."""
    made = []
    for side in sides:
        shares = np.linspace(0, 1, 6) * reach
        line = [(x, side * wide * np.sin(share * np.pi / 2) ** full, keel + (top - keel) * (1 - np.cos(share * np.pi / 2)) ** 0.85) for share in shares]
        made.append(pole(line, [thick] * 5 + [thick * (0.75 if reach == 1.0 else 0.35)], paint, 5, seed=seed + side, rough=0.12))
    return made


def oar(blade: Vector, grip: Vector, seed: int, paint: str = "marsh_wood") -> list[Part]:
    """An oar from the end of its blade to its grip."""
    start, end = np.array(blade, np.float32), np.array(grip, np.float32)
    way = (end - start) / np.linalg.norm(end - start)
    side = np.cross(way, (0, 0, 1))
    side /= np.linalg.norm(side)
    face = np.cross(side, way)
    line = np.array([start, start + way * 0.10, start + way * 0.45, start + way * 0.58], np.float32)
    leaf = strake(line, np.broadcast_to(face, (4, 3)), np.array((0.13, 0.17, 0.15, 0.05)), 0.022, paint, seed)
    return [leaf, pole([start + way * 0.45, end], [0.024, 0.021], paint, 6, seed=seed + 1, rough=0.05)]
