"""Painting a clay: what its surface is like at any point, by the paints its forms name."""
from collections.abc import Callable, Sequence
from dataclasses import dataclass

import numpy as np

from forms import Clay, Line

EDGE = 0.0025
"""How softly one form's paint gives way to the next one's, in metres."""
RELIEF_STEP = 0.0012
"""How far apart the heights are read that a slope is worked out from, in metres."""
SHADE_STEPS = np.array([0.012, 0.03, 0.065, 0.13], np.float32)
"""How far out the clay is looked for that shades a point, in metres."""


@dataclass
class Spots:
    """Points on a surface: where they are, which way is out, and which way the hair or cloth runs there."""

    at: np.ndarray
    out: np.ndarray
    grain: np.ndarray

    def those(self, kept: np.ndarray) -> "Spots":
        return Spots(self.at[kept], self.out[kept], self.grain[kept])


@dataclass
class Coat:
    """What a surface is like at some points: its colour (red, green and blue, 0 to 1, as a screen shows them), how rough, how much of a metal, how far it stands out in metres, and how much of its colour it gives off as light."""

    colour: np.ndarray
    rough: np.ndarray | float = 0.8
    metal: np.ndarray | float = 0.0
    relief: np.ndarray | float = 0.0
    glow: np.ndarray | float = 0.0


Paint = Callable[[Spots], Coat]


@dataclass
class Painted:
    colour: np.ndarray
    rough: np.ndarray
    metal: np.ndarray
    glow: np.ndarray
    out: np.ndarray


def painted(clay: Clay, points: np.ndarray, paints: dict[str, Paint]) -> Painted:
    """The surface at these points of the clay, its relief worked into which way is out."""
    out = clay.outward(points)
    shares = clay.shares(points, EDGE)
    grain = sum(shares[:, index, None] * form.grain_at(points) for index, form in enumerate(clay.forms) if shares[:, index].any())
    grain -= out * (grain * out).sum(-1, keepdims=True)
    grain /= np.maximum(np.linalg.norm(grain, axis=-1, keepdims=True), 1e-6)
    spots = Spots(points, out, grain)
    by_paint = {name: shares[:, [form.paint == name for form in clay.forms]].sum(-1) for name in {form.paint for form in clay.forms}}
    coat = coated(spots, by_paint, paints)
    across = np.cross(out, grain)
    slopes = []
    for way in (grain, across):
        moved = Spots(points + way * RELIEF_STEP, out, grain)
        slopes.append((coated(moved, by_paint, paints).relief - coat.relief) / RELIEF_STEP)
    tilted = out - grain * slopes[0][:, None] - across * slopes[1][:, None]
    return Painted(coat.colour, np.asarray(coat.rough), np.asarray(coat.metal), np.asarray(coat.glow), tilted / np.linalg.norm(tilted, axis=-1, keepdims=True))


def coated(spots: Spots, by_paint: dict[str, np.ndarray], paints: dict[str, Paint]) -> Coat:
    count = len(spots.at)
    colour = np.zeros((count, 3), np.float32)
    rough, metal, relief, glow = (np.zeros(count, np.float32) for _ in range(4))
    for name, share in by_paint.items():
        used = share > 0.004
        if used.any():
            coat = paints[name](spots.those(used))
            colour[used] += coat.colour * share[used, None]
            rough[used] += coat.rough * share[used]
            metal[used] += coat.metal * share[used]
            relief[used] += coat.relief * share[used]
            glow[used] += coat.glow * share[used]
    return Coat(colour, rough, metal, relief, glow)


def shade(clays: list[Clay], points: np.ndarray, out: np.ndarray, size: float = 1.0) -> np.ndarray:
    """How open to the sky each point is, from 0 (shut in) to 1, by how near the clay is on the way out."""
    shut = np.zeros(len(points), np.float32)
    for weight, step in zip((0.3, 0.3, 0.25, 0.15), SHADE_STEPS * size):
        ahead = points + out * step
        near = np.min([clay.distance(ahead, step) for clay in clays], 0)
        shut += weight * np.clip((step - near) / step, 0, 1.6)
    return np.clip(1 - shut, 0, 1)


def mix(one: np.ndarray, other: np.ndarray, share: np.ndarray) -> np.ndarray:
    """One colour turning into another as the share goes from 0 to 1."""
    share = np.clip(share, 0, 1)[:, None]
    return np.asarray(one, np.float32) * (1 - share) + np.asarray(other, np.float32) * share


def rgb(code: str) -> np.ndarray:
    return np.array([int(code[at : at + 2], 16) for at in (1, 3, 5)], np.float32) / 255


def rise(values: np.ndarray, start: float | np.ndarray, end: float | np.ndarray) -> np.ndarray:
    """0 before `start`, 1 past `end`, and smoothly between; `start` may be the greater."""
    share = np.clip((values - start) / (end - start), 0, 1)
    return share * share * (3 - 2 * share)


def from_lines(points: np.ndarray, lines: Sequence[Line], counted: tuple[float, float, float] = (1, 0.35, 1)) -> np.ndarray:
    """How far each point is from the nearest of these lines. `counted` is how much each way counts: little into a face, so that lines needn't lie right on the skin."""
    squeeze = np.array(counted, np.float32)
    found = np.full(len(points), 9.0, np.float32)
    for line in lines:
        places = np.array(line, np.float32) * squeeze
        for start, end in zip(places[:-1], places[1:]):
            along = end - start
            share = np.clip((points * squeeze - start) @ along / max(along @ along, 1e-12), 0, 1)[:, None]
            found = np.minimum(found, np.linalg.norm(points * squeeze - start - share * along, axis=-1))
    return found
