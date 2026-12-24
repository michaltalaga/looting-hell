"""The walls of what people lived in, and what is let into them: doors, windows and planks."""
import numpy as np

import remains
from noise import cloudy
from part import Part, panel, pole
from timber import beam, boards

FRONT, BACK, LEFT, RIGHT = (0, -1, 0), (0, 1, 0), (-1, 0, 0), (1, 0, 0)
"""The ways a wall may look."""


def crooked(lean: tuple[float, float] = (0.0, 0.0), sag: float = 0.0, ridge: tuple[float, float] = (0.0, 1.0), half: float = 3.0, wander: float = 0.05, seed: int = 0):
    """Bends a building: it leans by so many metres for each metre up, its roof sags in the middle between two heights, and nothing in it is quite straight. `half` is half its length."""

    def bend(points: np.ndarray) -> np.ndarray:
        height = np.maximum(points[:, 2:], 0)
        drop = sag * np.clip((height - ridge[0]) / (ridge[1] - ridge[0]), 0, 1) * np.clip(1 - (points[:, :1] / half) ** 2, 0, 1)
        off = np.stack([cloudy(points.astype(np.float32), 1.7, 501 + seed + axis, 2) - 0.5 for axis in range(3)], -1) * wander * 2 * np.clip(height / 0.6, 0, 1)
        return points + np.concatenate([height * lean[0], height * lean[1], -drop], 1) + off

    return bend


def facing(out: tuple[float, float, float]) -> np.ndarray:
    """Axes of a wall that looks this way: x along it to the right as it is looked at, y up."""
    way = np.array(out, np.float32)
    return np.stack([np.cross((0, 0, 1), way), (0, 0, 1), way], -1).astype(np.float32)


def barred_window(x: float, y: float, z: float, wide: float, tall: float, out: tuple[float, float, float], seed: int, planks: int = 2, light: str = "ember") -> list[Part]:
    """A window with a sick light in it, iron bars, a rough frame, and planks nailed over it; its middle at a place on a wall that looks `out`."""
    middle, way = np.array((x, y, z), np.float32), np.array(out, np.float32)
    side = np.cross((0, 0, 1), way)
    up = np.array((0, 0, 1), np.float32)

    def at(across: float, high: float, off: float) -> np.ndarray:
        return middle + side * across + up * high + way * off

    made = [beam(at(-wide / 2, 0, 0.01), at(wide / 2, 0, 0.01), tall, 0.04, light, seed, out, 0, 0, 0)]
    made += [beam(at(-wide / 2 - 0.10, sign * tall / 2, 0.05), at(wide / 2 + 0.10, sign * tall / 2, 0.05), 0.12, 0.14, "dark_wood", seed + 3 + sign, out) for sign in (-1, 1)]
    made += [beam(at(sign * wide / 2, -tall / 2, 0.045), at(sign * wide / 2, tall / 2, 0.045), 0.10, 0.12, "dark_wood", seed + 6 + sign, out) for sign in (-1, 1)]
    made += [pole([at(share * wide, -tall / 2, 0.05), at(share * wide, tall / 2, 0.05)], [0.014, 0.014], "iron", 4, seed=seed + 9, ends=(False, False)) for share in (-0.25, 0.0, 0.25)]
    rng = np.random.default_rng(seed)
    for index in range(planks):
        high = (index - (planks - 1) / 2) * tall * 0.46 + rng.uniform(-0.04, 0.04)
        lean = rng.uniform(-0.12, 0.12)
        made.append(beam(at(-wide * 0.72, high - lean, 0.14), at(wide * 0.72, high + lean, 0.14), 0.15, 0.03, "pale_wood", seed + 20 + index, out, 0.004, ends=("broken", "sawn")))
        made += [remains.nail(at(sign * wide * 0.56, high + sign * lean * 0.8, 0.155), out, 0.018, seed + index) for sign in (-1, 1)]
    return made


def old_door(x: float, y: float, foot: float, wide: float, tall: float, seed: int) -> list[Part]:
    """A plank door in the front wall, bound with iron, a warrant nailed to it."""
    made = boards((x - wide / 2, y - 0.03, foot), (wide, 0, 0), (0, 0, tall), 5, 0.05, "wood", seed, 0.015, 0.05)
    for high in (0.22, 0.74):
        made.append(beam((x - wide / 2, y - 0.075, foot + tall * high), (x + wide * 0.36, y - 0.075, foot + tall * high), 0.075, 0.022, "iron", seed + int(high * 50), narrow=0.45))
        made += [remains.nail((x + wide * share, y - 0.088, foot + tall * high), FRONT, 0.020, seed) for share in (-0.40, -0.14, 0.12)]
    made += [beam((x + sign * (wide / 2 + 0.08), y - 0.05, foot - 0.02), (x + sign * (wide / 2 + 0.08), y - 0.05, foot + tall + 0.05), 0.17, 0.18, "dark_wood", seed + 12 + sign, cuts=1) for sign in (-1, 1)]
    made.append(beam((x - wide / 2 - 0.28, y - 0.07, foot + tall + 0.10), (x + wide / 2 + 0.28, y - 0.07, foot + tall + 0.08), 0.22, 0.22, "dark_wood", seed + 15, cuts=1))
    made += remains.parchment((x + 0.02, y - 0.065, foot + tall * 0.66), FRONT, 0.24, 0.36, seed)
    return made


def gothic(wide: float, low: float, spring: float, top: float, steps: int = 4) -> list[tuple[float, float]]:
    """A pointed arch's outline, counter-clockwise from its left foot; its sides start to bend at `spring`."""
    right = [(wide / 2, low)] + [(wide / 2 * (1 - share**1.9), spring + (top - spring) * share) for share in np.linspace(0, 1, steps + 1)[:-1]]
    return [(-wide / 2, low), *right, (0.0, top)] + [(-x, z) for x, z in reversed(right[1:])]


def lancet(at: tuple[float, float, float], out: tuple[float, float, float], wide: float, tall: float, seed: int, light: str = "blood_glass") -> list[Part]:
    """A pointed window, its light behind leads, in a stone frame."""
    axes, spot = facing(out), np.array(at, np.float32)
    outline = gothic(wide, -tall / 2, tall * 0.12, tall / 2)
    parts = [panel(outline, 0.05, light, spot + axes @ (0, 0, 0.01), axes, seed)]
    ring = [spot + axes @ (x * 1.10, y * 1.05, 0.05) for x, y in (*outline[1:], outline[0], outline[1])]
    parts.append(pole(ring, [0.062] * len(ring), "rock", 5, seed=seed + 1, rough=0.10))
    parts += [pole([spot + axes @ (x, -tall / 2, 0.045), spot + axes @ (x, tall * (0.46 if x == 0 else 0.28), 0.045)], [0.014, 0.014], "iron", 3, seed=seed + 2, ends=(False, False)) for x in (-wide * 0.25, 0.0, wide * 0.25)]
    parts += [pole([spot + axes @ (-wide / 2, y, 0.05), spot + axes @ (wide / 2, y, 0.05)], [0.012, 0.012], "iron", 3, seed=seed + 3, ends=(False, False)) for y in (-tall * 0.22, tall * 0.08)]
    return parts


def planked(at: tuple[float, float, float], out: tuple[float, float, float], wide: float, low: float, high: float, peak: float, count: int, seed: int, paint: str = "wood") -> list[Part]:
    """A wall of upright planks this wide, up to `high` at its ends and to `peak` in its middle, over the darkness behind it. `at` is the middle of its foot line on the ground."""
    axes, spot = facing(out), np.array(at, np.float32)
    rng = np.random.default_rng(seed)
    half, each = wide / 2, wide / count
    parts = [panel([(-half, low), (half, low), (half, high), (0, peak), (-half, high)], 0.10, "charred", spot, axes, seed)]
    for index in range(count):
        x = -half + each * (index + 0.5)
        top = high + (peak - high) * (1 - abs(x) / half)
        foot = low - rng.uniform(0.0, 0.10)
        parts.append(beam(spot + axes @ (x + rng.uniform(-0.01, 0.01), foot, 0.07), spot + axes @ (x + rng.uniform(-0.02, 0.02), top - 0.02, 0.07), each * rng.uniform(0.86, 0.97), 0.035 * rng.uniform(0.8, 1.4), paint, seed * 53 + index, out, 0.004, 0.05, 0, ("broken" if rng.uniform() < 0.2 else "sawn", "sawn")))
    return parts


def jagged(half: float, low: float, tops: tuple[float, ...]) -> list[tuple[float, float]]:
    """A broken wall's outline, its top at these heights from its right end to its left."""
    return [(-half, low), (half, low), *[(x, top) for x, top in zip(np.linspace(half, -half, len(tops)), tops)]]
