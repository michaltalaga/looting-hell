"""Patterns with no repeat, anywhere in space: blotches, grain drawn out along a direction, and pebbles."""
import numpy as np

PRIMES = np.array([374761393, 668265263, 1274126177], np.uint32)
SCRAMBLE = np.uint32(1103515245)
ASKEW = np.array([[0.36, 0.48, -0.80], [-0.80, 0.60, 0.0], [0.48, 0.64, 0.60]], np.float32)
"""Turns the pattern's own grid away from the figures', so that no weave shows on their surfaces."""


def random_at(cells: np.ndarray, seed: int = 0) -> np.ndarray:
    """A number from 0 to 1 for each whole-numbered cell, always the same one."""
    with np.errstate(over="ignore"):
        mixed = (cells.astype(np.int64).astype(np.uint32) * PRIMES).sum(-1, dtype=np.uint32) + np.uint32(seed * 7919)
        mixed = (mixed ^ (mixed >> np.uint32(13))) * SCRAMBLE
        mixed = (mixed ^ (mixed >> np.uint32(16))) * PRIMES[0]
    return ((mixed >> np.uint32(8)) & np.uint32(0xFFFF)).astype(np.float32) / 65535


def blotches(points: np.ndarray, size: float, seed: int = 0) -> np.ndarray:
    """Soft blotches about this wide, from 0 to 1."""
    scaled = (points @ ASKEW + seed * 0.37) / size
    cell = np.floor(scaled)
    share = (scaled - cell).astype(np.float32)
    share = share * share * (3 - 2 * share)
    total = np.zeros(len(points), np.float32)
    for corner in range(8):
        step = np.array([corner & 1, corner >> 1 & 1, corner >> 2 & 1])
        weight = np.where(step, share, 1 - share).prod(-1)
        total += weight * random_at(cell + step, seed)
    return total


def cloudy(points: np.ndarray, size: float, seed: int = 0, layers: int = 3) -> np.ndarray:
    """Blotches with smaller ones over them, from 0 to 1."""
    total, whole = np.zeros(len(points), np.float32), 0.0
    for layer in range(layers):
        share = 0.5**layer
        total += share * blotches(points, size * share, seed + layer)
        whole += share
    return total / whole


def strands(points: np.ndarray, grain: np.ndarray, width: float, length: float, seed: int = 0) -> np.ndarray:
    """Streaks this wide, drawn out this long along each point's own `grain`: hair, fibres, wood. From 0 to 1, mostly near the middle."""
    total = np.zeros(len(points), np.float32)
    # Close enough together that no blotch shows twice along a streak.
    samples = int(np.ceil(1.1 * length / width))
    for along in np.linspace(-0.5, 0.5, samples):
        total += blotches(points + grain * (along * length), width, seed)
    return np.clip((total / samples - 0.5) * np.sqrt(samples) * 0.8 + 0.5, 0, 1)


def pebbles(points: np.ndarray, size: float, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """A surface packed with pebbles this wide: how near each point is to its pebble's edge (0 there, 1 in its middle), and a number for each pebble."""
    scaled = points / size
    cell = np.floor(scaled)
    first = np.full(len(points), 9.0, np.float32)
    second = first.copy()
    which = np.zeros(len(points), np.float32)
    for step in np.ndindex(3, 3, 3):
        at = cell + np.array(step) - 1
        middle = at + np.stack([random_at(at, seed + axis) for axis in range(3)], -1)
        away = np.linalg.norm(scaled - middle, axis=-1).astype(np.float32)
        nearer = away < first
        second = np.where(nearer, first, np.minimum(second, away))
        which = np.where(nearer, random_at(at, seed + 5), which)
        first = np.where(nearer, away, first)
    return np.clip((second - first) * 1.6, 0, 1), which
