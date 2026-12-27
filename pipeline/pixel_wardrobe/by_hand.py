"""What a hand draws on a figure that is painted in tones (`brush.py`): folds and torn hems of cloth, locks of hair, seams,
and blotches of rust and grime."""
from collections.abc import Callable, Sequence
from dataclasses import dataclass

import numpy as np
from draped import Limit, Ring, bell
from forms import Form, limb, shaped
from noise import blotches, random_at
from paint import rise
from paints import INSIDE
from stand import Mark, Stand

EVERYWHERE = np.full(3, 9.0, np.float32)
"""The corner of a box that holds any figure."""


def anywhere(distance: Callable[[np.ndarray], np.ndarray], paint: str = INSIDE) -> Form:
    """A form for a mark alone, given by which points are in it: those less than 0."""
    return Form(distance, -EVERYWHERE, EVERYWHERE, (), paint)


def tinted(form: Form, tone: int, on: tuple[str, ...] = (), off: float = 0.0015) -> Mark:
    """All of one form a tone darker or lighter than those round it, such as one lock of hair among others."""
    return Mark(form.but(distance=lambda points: form.distance(points) - off), on, tone=tone)


def line(points: Sequence[Sequence[float]], wide: float, bones: str, tone: int = -2, on: tuple[str, ...] = ()) -> Mark:
    """A thin line through these places, this wide."""
    return Mark(limb(points, [wide / 2] * len(points), bones, INSIDE), on, tone=tone)


def patches(size: float, share: float, seed: int, paint: str = INSIDE, on: tuple[str, ...] = (), tone: int = 0) -> Mark:
    """Blotches about this large that cover more or less this share of a paint: in a paint of their own, or as a tone of what is there."""
    return Mark(anywhere(lambda points: 1 - share - blotches(points, size, seed), paint), on, tone=tone)


@dataclass(frozen=True)
class Folds:
    """Cloth that falls in folds round the figure from one height, where there are none yet, to another, where they are deepest."""

    count: int
    deep: float
    top: float
    bottom: float
    middle: float = 0.0
    """How far ahead the middle lies that they go round."""
    seed: float = 0.0

    def phase(self, points: np.ndarray) -> np.ndarray:
        """Where round a fold each point is: 0 on its ridge, a half turn in its valley; no two folds are quite as wide."""
        turn = np.arctan2(points[:, 0], points[:, 2] - self.middle)
        return self.count * turn + 1.1 * np.sin(2 * turn + self.seed) + 0.7 * np.sin(3 * turn + 2.3 * self.seed)

    def on(self, form: Form) -> Form:
        push = lambda points: self.deep * rise(points[:, 1], self.top, self.bottom) * (np.cos(self.phase(points)) - 0.35)
        return shaped(form, push, self.deep)

    def marks(self, *on: str) -> list[Mark]:
        """A dark line down each valley, broader the lower it goes, and a light one down every other ridge."""
        depth = lambda points: rise(points[:, 1], self.top - 0.02, self.bottom)
        valley = lambda wide: anywhere(lambda points: np.cos(self.phase(points)) + 1 - wide * depth(points))
        ridge = anywhere(lambda points: 1 - np.cos(self.phase(points) + 0.5) - 0.16 * depth(points))
        return [Mark(valley(0.42), on, tone=-1), Mark(valley(0.13), on, tone=-1), Mark(ridge, on, tone=1)]


def torn(hem: float, deep: float, count: int, middle: float = 0.0, seed: int = 0) -> Limit:
    """A limit: only what lies above a hem torn into this many tongues round the figure, some rents this deep and others less."""

    def past(points: np.ndarray) -> np.ndarray:
        place = count * (np.arctan2(points[:, 0], points[:, 2] - middle) / (2 * np.pi) + 0.5)
        place = place + 0.18 * np.sin(2.7 * place + seed)
        rent = np.round(place)
        long = 0.25 + 0.75 * random_at(np.stack([rent % count, np.full(len(rent), seed), np.zeros(len(rent))], -1), 5)
        jag = np.maximum(0, 1 - np.abs(place - rent) / 0.36)
        # A rent's sides are steep, so what is said to be far from them lies nearer.
        return 0.35 * (hem + deep * long * jag - points[:, 1])

    return past


def hollow(stand: Stand, rings: list[Ring], thick: float, up_to: float) -> tuple[Limit, Form]:
    """What is left of a skirt through these rings when its foot is hollow up to a height, so that legs show through its rents: a limit, and the form of the hollow."""
    inner = bell(stand, [(high, wide - thick, deep - thick, ahead) for high, wide, deep, ahead in rings], INSIDE)
    room = inner.but(distance=lambda points: np.maximum(inner.distance(points.clip([-9, rings_low(rings) + 0.01, -9], 9)), points[:, 1] - up_to), low=inner.low - (0, 0.1, 0))
    return (lambda points: -room.distance(points)), room


def rings_low(rings: list[Ring]) -> float:
    return min(high for high, *_ in rings)


def ringed(form: Form, start: np.ndarray, end: np.ndarray, count: float, deep: float) -> Form:
    """A sleeve or a leg that its cloth is pushed together on: rings between these places."""
    along = np.asarray(end) - np.asarray(start)

    def push(points: np.ndarray) -> np.ndarray:
        share = (points - start) @ along / (along @ along)
        askew = 0.9 * np.sin(np.arctan2(points[:, 0] - start[0], points[:, 2] - start[2]))
        return deep * np.cos(2 * np.pi * count * share + askew) * rise(share, -0.1, 0.15) * rise(share, 1.1, 0.9)

    return shaped(form, push, deep)
