"""Rags that hang from a creature's hips, torn from the hem up, and paints that several creatures share."""
from collections.abc import Sequence
from dataclasses import dataclass, replace

import numpy as np
from cloth import Skirt, turn_of
from forms import Form
from paint import Coat, Paint, Spots, rise

THICK = 0.018
"""How thick a rag is sculpted, in metres: thinner cloth shreds when it is cut light."""


@dataclass(frozen=True)
class Slit:
    """A tear from the hem up: how far round from the front it is (its left more than 0), how wide at the hem, both in radians, and how high it reaches."""

    turn: float
    wide: float
    top: float


def rags(bell: Skirt, slits: Sequence[Slit]) -> Form:
    """The cloth of a skirt as a sheet with an inside, parted by tears."""

    def distance(points: np.ndarray) -> np.ndarray:
        out, surface = bell.radius(points)
        turn, high = turn_of(points), points[:, 2]
        sheet = np.maximum.reduce([(out - surface) * 0.9, (surface - THICK - out) * 0.9, bell.hem_at(points) - high, high - bell.top - 0.012 * np.sin(5 * turn)])
        for slit in slits:
            round_it = np.abs((turn - slit.turn + np.pi) % (2 * np.pi) - np.pi)
            open_by = slit.wide * np.clip((slit.top - high) / (slit.top - bell.hem), -1, 1)
            sheet = np.maximum(sheet, np.minimum((open_by - round_it) * out, (slit.top - high) * 0.7))
        return sheet

    return bell.form("cloth").but(distance=distance)


def girdle(bell: Skirt, high: float, places: int = 16) -> np.ndarray:
    """A line round the cloth at a height, back to where it starts."""
    middle = bell.build.ring(bell.top)[1]
    found = []
    for turn in np.linspace(0, 2 * np.pi, places + 1):
        way = np.array((np.sin(turn), -np.cos(turn), 0))
        line = (np.linspace(0.02, 0.5, 500)[:, None] * way + (0, middle, high)).astype(np.float32)
        out, surface = bell.radius(line)
        found.append(line[int(np.argmax(out > surface))])
    return np.array(found)


def dyed(under: Paint, dye: Sequence[float]) -> Paint:
    """A paint with its colours multiplied by these."""

    def paint(spots: Spots) -> Coat:
        coat = under(spots)
        return replace(coat, colour=coat.colour * np.array(dye, np.float32))

    return paint


def lit(under: Paint, place: np.ndarray, near: float, far: float, colour: np.ndarray, much: float) -> Paint:
    """A paint lit up round a place on the left and its like on the right, from inside: all of it nearer than `near`, none past `far`, in metres."""

    def paint(spots: Spots) -> Coat:
        coat = under(spots)
        left = spots.at * np.where(spots.at[:, :1] < 0, (-1, 1, 1), 1)
        share = much * rise(np.linalg.norm(left - place, axis=-1), far, near)
        return replace(coat, colour=coat.colour * (1 - share[:, None]) + colour * share[:, None], glow=np.maximum(coat.glow, share))

    return paint
