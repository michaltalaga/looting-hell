"""Straw: thatched roofs, and bundles of it."""
from collections.abc import Sequence

import numpy as np

from noise import cloudy
from part import Part, Vector, sheet


def thatched(ridge: tuple[Vector, Vector], eaves: tuple[Vector, Vector], thick: float = 0.30, tiers: int = 4, columns: int = 18, seed: int = 0, lumps: float = 0.12, ragged: float = 0.22, holes: Sequence[tuple[int, int]] = (), paint: str = "thatch") -> list[Part]:
    """One slope of a thatched roof, laid in tiers from its ridge down to its eaves, each hanging over the next in tatters. `holes` are the (tier, column) that have fallen in, counted from the ridge."""
    rng = np.random.default_rng(seed)
    top, foot = (np.array(line, np.float32) for line in (ridge, eaves))
    out = np.cross(foot[1] - foot[0], top[0] - foot[0])
    out /= np.linalg.norm(out)
    shares = np.linspace(0, 1, columns + 1)[:, None]
    high, low = top[0] + (top[1] - top[0]) * shares, foot[0] + (foot[1] - foot[0]) * shares
    deep, wide = float(np.linalg.norm(low[0] - high[0])), float(np.linalg.norm(foot[1] - foot[0]))
    fall = (low[0] - high[0]) / deep

    def at(share: float, off: float) -> np.ndarray:
        line = high + (low - high) * share
        lump = cloudy(line.astype(np.float32), 0.6, 401 + seed, 2)[:, None] - 0.5
        return line + out * (off + 2 * lumps * lump)

    made = []
    for tier in range(tiers):
        start, end = max(tier / tiers - 0.03, 0), (tier + 1) / tiers
        teeth = np.where(np.arange(columns + 1) % 2 == tier % 2, 1.0, -0.25)[:, None] * rng.uniform(0.35, 1.0, (columns + 1, 1)) * ragged
        clumps = (cloudy(np.linspace(0, wide, columns + 1, dtype=np.float32)[:, None] * np.ones((1, 3), np.float32), 0.7, 411 + seed + tier, 2)[:, None] - 0.5) * 2.2 * ragged
        hem = at(end, thick * 0.95) + fall * (teeth + clumps + 0.06)
        grid = np.array([at(start, thick * 0.35), at((start + end) / 2, thick * 0.95), hem, hem - out * thick * 0.55 - fall * 0.12], np.float32)
        long = (end - start) * deep
        drops = np.array([0, long / 2, long, long + thick * 0.6], np.float32) + 3.1 * tier
        flat = np.stack([np.broadcast_to(drops[:, None], grid.shape[:2]), np.broadcast_to(shares[:, 0] * wide, grid.shape[:2]), np.zeros(grid.shape[:2])], -1).astype(np.float32)
        kept = np.array([[(tier, column) not in holes for column in range(columns)]] * 3)
        made.append(sheet(grid, flat, paint, seed=seed * 7 + tier, kept=kept))
    return made


def verge(ridge: Vector, eave: Vector, thick: float, out: Vector, seed: int = 0, paint: str = "thatch") -> Part:
    """The thickness of a thatched roof seen at its end, from its ridge down to its eave; `out` is the way the roof's slope faces."""
    rng = np.random.default_rng(seed)
    top, foot, way = (np.array(place, np.float32) for place in (ridge, eave, out))
    shares = np.linspace(0, 1, 7)
    upper = np.array([top + (foot - top) * share + way * thick for share in shares])
    under = np.array([top + (foot - top) * share - way * thick * rng.uniform(0.0, 0.5) for share in shares])
    grid = np.stack([upper, under], 0).astype(np.float32)
    long = float(np.linalg.norm(foot - top))
    flat = np.stack([np.stack([np.full(7, drop), shares * long, np.zeros(7)], -1) for drop in (0.0, thick)], 0).astype(np.float32)
    return sheet(grid, flat, paint, seed=seed)


def tufts(profile: Sequence[tuple[float, float]], columns: int, seed: int = 0, paint: str = "thatch") -> list[Part]:
    """A stack of straw: a round heap of this radius at each height, from its foot up, built in layers that hang over each other in tatters."""
    rng = np.random.default_rng(seed)
    made = []
    angles = np.linspace(0, 2 * np.pi, columns + 1)
    round_it = np.stack([np.cos(angles), np.sin(angles), np.zeros(columns + 1)], -1)
    for layer, ((low_radius, low), (high_radius, high)) in enumerate(zip(profile[:-1], profile[1:])):
        uneven = 1 + 0.10 * rng.uniform(-1, 1, (3, columns + 1))
        uneven[:, -1] = uneven[:, 0]
        hang = 0.34 * np.where(np.arange(columns + 1) % 2 == layer % 2, 1.0, 0.35) * rng.uniform(0.5, 1.0, columns + 1)
        hang[-1] = hang[0]
        top = round_it * (high_radius * 0.84 * uneven[0])[:, None] + (0, 0, high + 0.18)
        middle = round_it * ((high_radius + low_radius) / 2 * 1.03 * uneven[1])[:, None] + (0, 0, (low + high) / 2)
        hem = round_it * (low_radius * 1.10 * uneven[2])[:, None] + (0, 0, low) - (0, 0, 1) * hang[:, None] * (layer > 0)
        under = hem * (0.90, 0.90, 1) + (0, 0, 0.05)
        long = high - low
        drops = np.array([0, long / 2, long + 0.1, long + 0.25]) + 2.3 * layer
        grid = np.array([top, middle, hem, under], np.float32)
        flat = np.stack([np.broadcast_to(drops[:, None], grid.shape[:2]), np.broadcast_to(angles * low_radius, grid.shape[:2]), np.zeros(grid.shape[:2])], -1).astype(np.float32)
        made.append(sheet(grid, flat, paint, seed=seed * 7 + layer))
    peak, height = profile[-1]
    crown = np.stack([round_it * peak * 1.6 + (0, 0, height - 0.02), round_it * 0.01 + (0, 0, height + 0.10)][::-1]).astype(np.float32)
    made.append(sheet(crown, np.stack([np.stack([np.full(columns + 1, drop), angles * peak, np.zeros(columns + 1)], -1) for drop in (0.0, 0.25)]).astype(np.float32), paint, seed=seed * 7 + 90))
    return made
