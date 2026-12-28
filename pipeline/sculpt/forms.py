"""Clay: lumps described by how far any point is from their surface, melted into each other or cut out of each other."""
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field, replace
from typing import Any

import numpy as np

from many import shared_out

BLOCK = 12
"""How many corners of a grid are worked out together, each way."""
NEAR_SLACK = 0.005
"""How much further a limb's piece may be than its nearest and still be looked at, in metres, since a flat limb's distance is near enough, not exact."""
FAR = 1.0
"""What a point too far off to matter counts as, in metres."""

OTHER_SIDE = {"_L": "_R", "_l": "_r"}
"""How a bone's name ends on the left, and on the right."""

Vector = Sequence[float] | np.ndarray
Line = Sequence[Vector] | np.ndarray
"""Places one after another."""
Box = tuple[Vector, Vector]
"""The lowest and the highest corner of a part of space."""


@dataclass(frozen=True)
class Form:
    """One lump of clay: how far points are from it (less than 0 inside), and the box it fits in."""

    distance: Callable[[np.ndarray], np.ndarray]
    low: np.ndarray
    high: np.ndarray
    bones: tuple[str, ...]
    """The bones it moves with; between several, each spot follows those it lies nearest."""
    paint: str
    grain: np.ndarray | Callable[[np.ndarray], np.ndarray] = field(default_factory=lambda: np.array([0.0, 0.0, -1.0], np.float32))
    """Which way its hair, cloth or wood runs: everywhere the same, or worked out for each point."""
    melt: float = 0.0
    """How far off it starts to melt into the clay already there, in metres; 0 leaves a crease."""
    cut: bool = False
    """Cuts its shape out of the clay already there, painting the inside, rather than adding to it."""
    lined: bool = False
    """Whether a cut shows its own paint however deep it goes; otherwise what it goes deep into shows through."""
    follow: Callable[[np.ndarray], np.ndarray] | None = None
    """How much each point follows each of its bones, a row a point, where that isn't by which bone is nearest."""

    def but(self, **changes: Any) -> "Form":
        return replace(self, **changes)

    def grain_at(self, points: np.ndarray) -> np.ndarray:
        return self.grain(points) if callable(self.grain) else np.broadcast_to(np.asarray(self.grain, np.float32), points.shape)


def ball(centre: Vector, radii: Vector | float, bones: str | tuple[str, ...], paint: str, turn: np.ndarray | None = None, **more: Any) -> Form:
    """An egg with these radii along its own axes, which `turn`'s columns give."""
    middle = np.array(centre, np.float32)
    radii = np.broadcast_to(np.array(radii, np.float32), 3)
    axes = np.eye(3, dtype=np.float32) if turn is None else turn.astype(np.float32)

    def distance(points: np.ndarray) -> np.ndarray:
        own = (points - middle) @ axes
        near = np.linalg.norm(own / radii, axis=-1)
        slope = np.linalg.norm(own / (radii * radii), axis=-1)
        return np.where(near < 1e-4, -radii.min(), near * (near - 1) / np.maximum(slope, 1e-6))

    reach = np.sqrt(((axes * radii) ** 2).sum(-1))
    return Form(distance, middle - reach, middle + reach, listed(bones), paint, **more)


def limb(points: Line, radii: Sequence[float | tuple[float, float]], bones: str | tuple[str, ...], paint: str, wide: Vector = (1, 0, 0), rounds: int = 4, **more: Any) -> Form:
    """A tube along a smooth line through these points, thick as given at each: a radius, or one along `wide` and one across it."""
    line = smooth(np.array(points, np.float32), rounds)
    pairs = np.array([radius if isinstance(radius, tuple) else (radius, radius) for radius in radii], np.float32)
    thick = smooth(pairs, rounds)
    side = np.array(wide, np.float32) / np.linalg.norm(wide)
    pieces = list(zip(line[:-1], line[1:], thick[:-1], thick[1:]))
    fattest, thinnest = np.maximum(thick[:-1], thick[1:]).max(-1), np.minimum(thick[:-1], thick[1:]).min(-1)

    def distance(at: np.ndarray) -> np.ndarray:
        nearest = np.full(len(at), 1e3, np.float32)
        for start, end, first, last in (pieces[index] for index in near_pieces(at, line, fattest, thinnest)):
            along = end - start
            off = at - start
            share = np.clip(off @ along / max(along @ along, 1e-12), 0, 1)
            off = off - share[:, None] * along
            broad, deep = (first[axis] + share * (last[axis] - first[axis]) for axis in (0, 1))
            across = off @ side
            rest = np.maximum(np.einsum("ij,ij->i", off, off) - across * across, 0) / (deep * deep)
            across = across * across / (broad * broad)
            near = np.sqrt(across + rest)
            slope = np.sqrt(across / (broad * broad) + rest / (deep * deep))
            flat = near * (near - 1) / np.maximum(slope, 1e-6)
            nearest = np.minimum(nearest, np.where(near < 1e-4, -np.minimum(broad, deep), flat))
        return nearest

    most = thick.max()
    more.setdefault("grain", unit(line[-1] - line[0]))
    return Form(distance, line.min(0) - most, line.max(0) + most, listed(bones), paint, **more)


def near_pieces(at: np.ndarray, line: np.ndarray, fattest: np.ndarray, thinnest: np.ndarray) -> np.ndarray:
    """Which pieces of a limb's line may be the nearest to any of these points: those that aren't surely further from all of them than another is."""
    if not len(at):
        return np.arange(0)
    low, high = at.min(0), at.max(0)
    middle, round_them = (low + high) / 2, float(np.linalg.norm(high - low)) / 2
    along = line[1:] - line[:-1]
    share = np.clip(((middle - line[:-1]) * along).sum(-1) / np.maximum((along * along).sum(-1), 1e-12), 0, 1)
    away = np.linalg.norm(middle - line[:-1] - share[:, None] * along, axis=-1)
    return np.flatnonzero(away - round_them - fattest <= (away + round_them - thinnest).min() + NEAR_SLACK)


def slab(centre: Vector, half: Vector, bones: str | tuple[str, ...], paint: str, turn: np.ndarray | None = None, rounding: float = 0.004, **more: Any) -> Form:
    """A box with rounded edges."""
    middle = np.array(centre, np.float32)
    inner = np.array(half, np.float32) - rounding
    axes = np.eye(3, dtype=np.float32) if turn is None else turn.astype(np.float32)

    def distance(points: np.ndarray) -> np.ndarray:
        past = np.abs((points - middle) @ axes) - inner
        return np.linalg.norm(np.maximum(past, 0), axis=-1) + np.minimum(past.max(-1), 0) - rounding

    reach = (np.abs(axes) * np.array(half)).sum(-1)
    return Form(distance, middle - reach, middle + reach, listed(bones), paint, **more)


def shaped(form: Form, by: Callable[[np.ndarray], np.ndarray | float], most: float) -> Form:
    """A form pushed out by as much as `by` says at each point, at most this far: folds, rings, dents."""
    return form.but(distance=lambda points: form.distance(points) - by(points), low=form.low - most, high=form.high + most)


def trimmed(form: Form, at: Vector, way: Vector) -> Form:
    """A form cut off flat: nothing of it is left past `at` going `way`."""
    end, ahead = np.array(at, np.float32), unit(way)
    return form.but(distance=lambda points: np.maximum(form.distance(points), (points - end) @ ahead))


def cut_off(at: Vector, way: Vector, reach: float, bones: str | tuple[str, ...], paint: str) -> Form:
    """Takes away all the clay already there past `at` going `way`, as far as `reach` from it."""
    end, ahead = np.array(at, np.float32), unit(way)
    return Form(lambda points: (end - points) @ ahead, end - reach, end + reach, listed(bones), paint, cut=True)


def hoop(centre: Vector, axis: Vector, radii: tuple[float, float], thick: float, high: float, bones: str | tuple[str, ...], paint: str, up: Vector = (0, 0, 1), **more: Any) -> Form:
    """A flat band round an axis, such as a belt: an oval this wide to its side and along `up`, this thick, and this high along its axis."""
    middle, turn = np.array(centre, np.float32), facing(axis, up)

    def distance(points: np.ndarray) -> np.ndarray:
        own = (points - middle) @ turn
        near = np.hypot(own[:, 0] / radii[0], own[:, 2] / radii[1])
        slope = np.hypot(own[:, 0] / radii[0] ** 2, own[:, 2] / radii[1] ** 2)
        off = np.abs(near * (near - 1) / np.maximum(slope, 1e-6))
        return np.maximum(off - thick / 2, np.abs(own[:, 1]) - high / 2)

    reach = (np.abs(turn) * (radii[0] + thick, high, radii[1] + thick)).sum(-1)
    return Form(distance, middle - reach, middle + reach, listed(bones), paint, **more)


def placed(form: Form, at: Vector, scale: float = 1.0, turn: np.ndarray | None = None) -> Form:
    """A form made about its own middle, put at a place, made this many times larger, and turned by `turn`, whose columns are its own axes there."""
    middle, follow = np.array(at, np.float32), form.follow
    axes = np.eye(3, dtype=np.float32) if turn is None else turn.astype(np.float32)

    def own(points: np.ndarray) -> np.ndarray:
        return (points - middle) @ axes / scale

    corners = np.array([[(form.low, form.high)[side][axis] for axis, side in enumerate(sides)] for sides in np.ndindex(2, 2, 2)], np.float32)
    there = middle + scale * corners @ axes.T
    return form.but(
        distance=lambda points: scale * form.distance(own(points)),
        low=there.min(0),
        high=there.max(0),
        melt=form.melt * scale,
        grain=lambda points: form.grain_at(own(points)) @ axes.T,
        follow=follow and (lambda points: follow(own(points))),
    )


def mirrored(form: Form) -> Form:
    """The same form on the figure's other side, moving with that side's bones."""
    flip, follow = np.array([-1, 1, 1], np.float32), form.follow
    names = tuple(name[:-2] + OTHER_SIDE.get(name[-2:], name[-2:]) for name in form.bones)
    return form.but(
        distance=lambda points: form.distance(points * flip),
        low=form.high * [-1, 0, 0] + form.low * [0, 1, 1],
        high=form.low * [-1, 0, 0] + form.high * [0, 1, 1],
        bones=names,
        grain=lambda points: form.grain_at(points * flip) * flip,
        follow=follow and (lambda points: follow(points * flip)),
    )


def knuckled(line: np.ndarray, shaft: float, joint: float, bone: str, paint: str) -> list[Form]:
    """Bones end to end along a line, thicker where they meet."""
    return [limb([start, start + 0.3 * (end - start), start + 0.7 * (end - start), end], [joint, shaft, shaft, joint], bone, paint, rounds=2) for start, end in zip(line[:-1], line[1:])]


def both(*forms: Form) -> list[Form]:
    """Each form, made on the left, on both sides."""
    return [side for form in forms for side in (form, mirrored(form))]


def smooth(points: np.ndarray, rounds: int) -> np.ndarray:
    """A curve through these points, with this many steps between each two (Catmull and Rom's)."""
    if len(points) < 3 or rounds < 2:
        return points
    ends = np.concatenate([2 * points[:1] - points[1:2], points, 2 * points[-1:] - points[-2:-1]])
    steps = np.linspace(0, 1, rounds, endpoint=False, dtype=np.float32)[:, None]
    found = []
    for before, start, end, after in zip(ends, ends[1:], ends[2:], ends[3:]):
        found.append(0.5 * (2 * start + (end - before) * steps + (2 * before - 5 * start + 4 * end - after) * steps**2 + (3 * start - before - 3 * end + after) * steps**3))
    return np.concatenate([*found, points[-1:]]).astype(np.float32)


def unit(way: Vector) -> np.ndarray:
    way = np.array(way, np.float32)
    return way / max(np.linalg.norm(way), 1e-9)


def facing(forward: Vector, up: Vector = (0, 0, 1)) -> np.ndarray:
    """Axes for a turned form: its own x to the side, y along `forward`, z upward."""
    ahead = unit(forward)
    side = unit(np.cross(ahead, up))
    return np.stack([side, ahead, np.cross(side, ahead)], -1)


def listed(names: str | tuple[str, ...]) -> tuple[str, ...]:
    return (names,) if isinstance(names, str) else names


class Clay:
    """Forms put together in order, each melting into, lying over or cutting those before it."""

    def __init__(self, forms: Sequence[Form], box: Box | None = None) -> None:
        """All of these forms, of which only what lies in the box is drawn, if one is given."""
        self.forms = list(forms)
        low, high = (np.array(corner, np.float32) for corner in box or (np.full(3, -np.inf), np.full(3, np.inf)))
        self.low = np.maximum(np.min([form.low for form in forms if not form.cut], 0), low)
        self.high = np.minimum(np.max([form.high for form in forms if not form.cut], 0), high)

    def distance(self, points: np.ndarray, reach: float = 0.0) -> np.ndarray:
        """How far each point is from the clay's surface, right within `reach` metres of it."""
        found = np.full(len(points), FAR, np.float32)
        low, high = points.min(0), points.max(0)
        for form in self.forms:
            margin = form.melt + reach + 0.01
            if (form.low - margin > high).any() or (form.high + margin < low).any():
                continue
            near = ((points > form.low - margin) & (points < form.high + margin)).all(-1)
            if near.any():
                found[near] = join(found[near], form.distance(points[near]), form)
        return found

    def on_grid(self, low: np.ndarray, step: float, shape: tuple[int, int, int]) -> np.ndarray:
        """The distance at every corner of a grid, right near the surface; worked out only in the grid's blocks that the surface may cross."""
        found = np.full(shape, FAR, np.float32)
        firsts = np.stack(np.meshgrid(*(np.arange(0, size, BLOCK) for size in shape), indexing="ij"), -1).reshape(-1, 3)
        middles = (low + step * (firsts + BLOCK / 2)).astype(np.float32)
        around = step * BLOCK
        near = np.concatenate(shared_out(lambda at: self.distance(middles[at : at + 1], around), range(len(middles))))
        blocks = [tuple(slice(start, min(start + BLOCK, size)) for start, size in zip(first, shape)) for first in firsts]
        for block, away in zip(blocks, near):
            if away < 0:
                found[block] = -FAR
        crossed = [block for block, away in zip(blocks, near) if abs(away) < around]

        def distances(block: tuple[slice, ...]) -> np.ndarray:
            axes = [low[axis] + step * np.arange(part.start, part.stop) for axis, part in enumerate(block)]
            points = np.stack(np.meshgrid(*axes, indexing="ij"), -1).astype(np.float32)
            return self.distance(points.reshape(-1, 3), 3 * step).reshape(points.shape[:3])

        for block, values in zip(crossed, shared_out(distances, crossed)):
            found[block] = values
        return found

    def outward(self, points: np.ndarray, step: float = 0.0015) -> np.ndarray:
        """The way straight out of the surface at each point."""
        corners = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
        way = sum(corner * self.distance(points + corner * step, 0.02)[:, None] for corner in corners)
        return way / np.maximum(np.linalg.norm(way, axis=-1, keepdims=True), 1e-9)

    def onto(self, points: np.ndarray, times: int = 3, most: float = 0.02) -> np.ndarray:
        """Points near the surface, moved onto it."""
        for _ in range(times):
            points = points - self.outward(points) * np.clip(self.distance(points, 0.02), -most, most)[:, None]
        return points

    def shares(self, points: np.ndarray, softness: float) -> np.ndarray:
        """How much of the surface at each point is each form's: a row a point, adding up to 1."""
        away = np.full((len(points), len(self.forms)), 9.0, np.float32)
        low, high = points.min(0) - 0.1, points.max(0) + 0.1
        for index, form in enumerate(self.forms):
            if (form.low > high).any() or (form.high < low).any():
                continue
            there = form.distance(points)
            away[:, index] = np.abs(there) if form.cut else there
            if form.lined:
                under = -there[:, None] - away[:, :index]
                away[:, :index] = np.where(under > 0, np.abs(there)[:, None] + under, away[:, :index])
        shares = np.exp(-(away - away.min(-1, keepdims=True)) / softness)
        return shares / shares.sum(-1, keepdims=True)


def lump(forms: Sequence[Form], bones: str | tuple[str, ...], paint: str, reach: float = 4.0) -> Form:
    """Forms put together as one, in one paint, for others to melt into: its distance is right within `reach` metres."""
    clay = Clay(forms)
    return Form(lambda points: clay.distance(points, reach), clay.low, clay.high, listed(bones), paint)


def join(before: np.ndarray, added: np.ndarray, form: Form) -> np.ndarray:
    if form.cut:
        return -melted(-before, added, form.melt)
    return melted(before, added, form.melt)


def melted(one: np.ndarray, other: np.ndarray, melt: float) -> np.ndarray:
    """The nearer of two distances, rounded where they come within `melt` of each other."""
    nearest = np.minimum(one, other)
    if melt <= 0:
        return nearest
    close = np.maximum(melt - np.abs(one - other), 0) / melt
    return nearest - close * close * melt / 4
