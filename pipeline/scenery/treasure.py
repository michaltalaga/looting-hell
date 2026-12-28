"""What hell hoards and churches had: candlesticks, cups and drifts of gold."""
import numpy as np

import remains
from forms import ball
from part import Part, lathe
from sculpted import sculpted

CLAY = ("prop",)


def candlestick(at: tuple[float, float, float], size: float, seed: int, paint: str = "gilt") -> list[Part]:
    x, y, z = at
    profile = [(0.11, 0.0), (0.10, 0.03), (0.03, 0.07), (0.045, 0.14), (0.025, 0.20), (0.035, 0.34), (0.022, 0.40), (0.07, 0.46), (0.0, 0.47)]
    return [lathe([(r * size, up * size) for r, up in profile], paint, 8, at, seed=seed), *remains.candle((x, y, z + 0.46 * size), 0.14 * size, 0.026 * size, seed + 1)]


def goblet(at: tuple[float, float, float], seed: int, paint: str = "silver", turn: np.ndarray | None = None) -> Part:
    return lathe([(0.055, 0.0), (0.045, 0.02), (0.014, 0.05), (0.014, 0.10), (0.05, 0.13), (0.065, 0.22), (0.055, 0.22), (0.0, 0.15)], paint, 8, at, turn, seed)


def coins(at: tuple[float, float, float], wide: float, high: float, seed: int, paint: str = "gilt") -> Part:
    """A drift of gold."""
    rng = np.random.default_rng(seed)
    lumps = [ball((0, 0, 0), (wide, wide * 0.8, high), CLAY, paint)] + [ball((rng.uniform(-0.8, 0.8) * wide, rng.uniform(-0.65, 0.65) * wide, 0), (wide * 0.4, wide * 0.4, high * rng.uniform(0.5, 0.9)), CLAY, paint, melt=0.05) for _ in range(5)]
    return sculpted(lumps, max(0.035, wide * 0.09), 240, at, seed=seed)
