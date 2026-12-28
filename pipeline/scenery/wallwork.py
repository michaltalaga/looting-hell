"""The walls of the houses that fighters go into: what they are filled with, their timbers, and the doorways and windows in them.

Every such house is made in two halves, cut at a man's chest: the lower one stays, the upper one the game lifts off while somebody is inside."""
from typing import Any, NamedTuple

import numpy as np

from part import Part, panel, pole
from timber import beam
from walls import facing

THICK = 0.20
FOOT, CUT, EAVE = 0.42, 1.12, 2.50
"""How high the stone foot of such a house goes, its lower half, and its walls."""
DOOR, LINTEL = 0.90, 2.12
WINDOW, SILL, HEAD = 0.80, 0.95, 1.78
DOORWAY = (-DOOR / 2, DOOR / 2)


class Wall(NamedTuple):
    """A wall from the ground up. Places on it are told by how far they are to the right of its middle, as it is looked at from outside, and how high."""

    out: tuple[float, float, float]
    """The way it looks."""
    foot: np.ndarray
    """The middle of its foot."""
    half: float
    """Half its length."""

    @property
    def axes(self) -> np.ndarray:
        return facing(self.out)


def timber(wall: Wall, start: tuple[float, float], end: tuple[float, float], wide: float, seed: int, off: float = 0.0, thick: float = THICK + 0.06, **more: Any) -> Part:
    """A beam in a wall, from one place on it to another."""
    return beam(wall.foot + wall.axes @ (*start, off), wall.foot + wall.axes @ (*end, off), wide, thick, "dark_wood", seed, wall.out, 0.004, 0.05, **more)


def infill(wall: Wall, outline: list[tuple[float, float]], seed: int, paint: str = "plaster", thick: float = THICK - 0.04) -> Part:
    return panel(outline, thick, paint, wall.foot, wall.axes, seed)


def square(left: float, right: float, low: float, high: float) -> list[tuple[float, float]]:
    return [(left, low), (right, low), (right, high), (left, high)]


def between(*openings: tuple[float, float], half: float) -> list[tuple[float, float]]:
    """What is left of a wall beside its openings, each from its left to its right, in their order."""
    edges = [-half, *(edge for opening in openings for edge in opening), half]
    return list(zip(edges[::2], edges[1::2]))


def doorway(wall: Wall, seed: int, at: float = 0.0, foot: float = -0.03) -> list[Part]:
    """The frame a door hangs in, as high as it is, on a worn stone."""
    axes, spot = wall.axes, wall.foot
    made = [timber(wall, (at + side * (DOOR / 2 + 0.075), 0), (at + side * (DOOR / 2 + 0.075), LINTEL + 0.02), 0.17, seed + side, thick=THICK + 0.10) for side in (-1, 1)]
    made.append(timber(wall, (at - DOOR / 2 - 0.30, LINTEL + 0.10), (at + DOOR / 2 + 0.30, LINTEL + 0.09), 0.20, seed + 3, thick=THICK + 0.14))
    made.append(beam(spot + axes @ (at - DOOR / 2 - 0.02, foot, 0.06), spot + axes @ (at + DOOR / 2 + 0.02, foot, 0.06), 0.46, 0.11, "rock", seed + 4, (0, 0, 1), 0, 0.04, 1))
    return made


def window(wall: Wall, left: float, right: float, seed: int) -> list[Part]:
    """A window with nothing left in it but its frame and iron."""
    axes, foot = wall.axes, wall.foot
    made = [timber(wall, (x, SILL - 0.02), (x, HEAD + 0.06), 0.11, seed + index, thick=THICK + 0.05) for index, x in enumerate((left, right))]
    made += [timber(wall, (left - 0.10, SILL), (right + 0.10, SILL), 0.12, seed + 2, thick=THICK + 0.14), timber(wall, (left - 0.08, HEAD), (right + 0.08, HEAD), 0.12, seed + 3, thick=THICK + 0.05)]
    wide = right - left
    made += [pole([foot + axes @ (left + wide * share, SILL, 0), foot + axes @ (left + wide * share + 0.01, HEAD, 0)], [0.014, 0.014], "iron", 4, seed=seed + 4, ends=(False, False)) for share in (0.26, 0.5, 0.74)]
    made += [pole([foot + axes @ (left, high, 0), foot + axes @ (right, high, 0)], [0.013, 0.013], "iron", 4, seed=seed + 5, ends=(False, False)) for high in (SILL + 0.42,)]
    return made
