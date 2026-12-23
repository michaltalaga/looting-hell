"""A cut across a face, through its left eye, sewn up with thread: painted over whatever paint the face has."""
from collections.abc import Callable
from dataclasses import dataclass

import numpy as np

from noise import blotches
from paint import Coat, Paint, Spots, from_lines, mix, rgb, rise
from skins import MUD

RIDGE, WOUND = rgb("#d6b1a5"), rgb("#6a3b36")
MILKY, MILKY_IRIS = rgb("#cfcdbf"), rgb("#a9b3b4")
UNDER = 0.35
"""How much it counts that a place lies deeper or shallower than the cut."""


@dataclass(frozen=True)
class Scar:
    """Where a face was cut, as places in its head's own measure."""

    line: list[tuple[float, float, float]]
    seen: tuple[float, float, float] = (0, -1, 0)
    """The side of the head it is on: only what faces this way is cut."""
    wide: float = 1.0
    """How wide it healed beside a cut in bare skin."""

    def on(self, under: Paint, own: Callable[[np.ndarray], np.ndarray]) -> Paint:
        """A face's paint with the cut over it. `own` turns places into the head's own measure."""
        way = np.array(self.seen, np.float32)
        flat = tuple(np.where(way != 0, UNDER, 1.0))
        eye = self.line[2][2]

        def paint(spots: Spots) -> Coat:
            coat, at = under(spots), own(spots.at)
            away = from_lines(at, [self.line], flat) / self.wide + 0.0010 * (blotches(at, 0.005, 71) - 0.5)
            side = at @ way > 0
            ridge, slit = rise(away, 0.0062, 0.0030) * side, rise(away, 0.0020, 0.0008) * side
            thread = rise(np.abs(at[:, 2] % 0.0125 - 0.006), 0.0013, 0.0006) * rise(away, 0.0088, 0.0074) * side * (np.abs(at[:, 2] - eye) > 0.012)
            colour = mix(mix(mix(coat.colour, RIDGE, 0.75 * ridge), WOUND, slit), MUD * 0.35, thread)
            return Coat(colour, coat.rough, coat.metal, coat.relief + 0.0011 * ridge - 0.0016 * slit + 0.0012 * thread, coat.glow)

        return paint


def through(eye: np.ndarray) -> Scar:
    """From the brow down through an eye that looks ahead, to the jaw."""
    x, y, z = (float(value) for value in eye)
    return Scar([(x - 0.0200, y - 0.012, z + 0.082), (x - 0.0060, y - 0.016, z + 0.037), (x + 0.0020, y - 0.013, z), (x + 0.0120, y - 0.001, z - 0.038), (x + 0.0180, y + 0.014, z - 0.074)])


def blinded(colour: np.ndarray, at: np.ndarray, iris: np.ndarray) -> np.ndarray:
    """An eye's colours, the left one milky; `iris` says how much of it each point is."""
    return np.where(at[:, :1] > 0, mix(MILKY, MILKY_IRIS, iris), colour)
