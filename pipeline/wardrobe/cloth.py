"""How anything is worn: cloth and leather grown out of the body they are made for, and skirts that hang from it, so that every piece fits every build."""
import hashlib
import inspect
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import bare_bones
import body
import build as builds
import forms
from build import Build, follows
from forms import Clay, Form, melted
from many import shared_out
from noise import cloudy, random_at
from paint import rise

Relief = Callable[[np.ndarray], np.ndarray]
Reach = Callable[[np.ndarray], np.ndarray]
"""How far each point is past where a piece ends: less than 0 where the piece is."""


KEPT_REACH = 0.070
"""How far from the skin cloth is still laid by it, in metres."""
CELL = 0.004
"""How finely the skin's distance is kept for the cloth over it, in metres."""


class Kept:
    """A clay's distance worked out once on a grid and read off it, much faster than from the clay; right within `reach` of its surface."""

    def __init__(self, low: np.ndarray, values: np.ndarray) -> None:
        self.low, self.values = low, values

    @classmethod
    def worked_out(cls, clay: Clay, reach: float) -> "Kept":
        low = clay.low - reach
        shape = tuple(np.ceil((clay.high + reach - low) / CELL).astype(int) + 1)
        coarse = 8
        firsts = np.stack(np.meshgrid(*(np.arange(0, size, coarse) for size in shape), indexing="ij"), -1).reshape(-1, 3)
        across = CELL * coarse
        parts = [firsts[at : at + 64] for at in range(0, len(firsts), 64)]
        near = np.concatenate(shared_out(lambda part: clay.distance((low + CELL * (part + coarse / 2)).astype(np.float32), reach + across), parts))
        kept = np.full(shape, reach, np.float32)
        blocks = [tuple(slice(start, min(start + coarse, size)) for start, size in zip(first, shape)) for first in firsts]
        for block, away in zip(blocks, near):
            if away < 0:
                kept[block] = -reach
        crossed = [block for block, away in zip(blocks, near) if abs(away) < reach + across]

        def filled(block: tuple[slice, ...]) -> np.ndarray:
            axes = [low[axis] + CELL * np.arange(part.start, part.stop) for axis, part in enumerate(block)]
            points = np.stack(np.meshgrid(*axes, indexing="ij"), -1).astype(np.float32)
            return np.clip(clay.distance(points.reshape(-1, 3), reach), -reach, reach).reshape(points.shape[:3])

        for block, values in zip(crossed, shared_out(filled, crossed)):
            kept[block] = values
        return cls(low, kept)

    def distance(self, points: np.ndarray) -> np.ndarray:
        most = np.array(self.values.shape) - 1.001
        at = np.clip((points - self.low) / CELL, 0, most)
        cell = at.astype(np.int64)
        share = (at - cell).astype(np.float32)
        found = np.zeros(len(points), np.float32)
        for corner in np.ndindex(2, 2, 2):
            weight = np.prod(np.where(np.array(corner, bool), share, 1 - share), -1)
            found += weight * self.values[tuple((cell + corner).T)]
        return found


def kept_skin(build: Build, clay: Clay) -> Kept:
    """The build's skin, worked out once for all the clothes made for it: it is kept in the machine's temporary folder until the body's shape changes."""
    made_from = "".join(inspect.getsource(module) for module in (bare_bones, body, builds, forms)) + str((CELL, KEPT_REACH)) + str([(name, *start, *end) for name, (start, end) in build.bones.items()])
    place = Path(tempfile.gettempdir()) / "looting-hell-wardrobe" / f"{build.name}-{hashlib.sha256(made_from.encode()).hexdigest()[:16]}.npz"
    if place.exists():
        with np.load(place) as saved:
            return Kept(saved["low"], saved["values"])
    kept = Kept.worked_out(clay, KEPT_REACH)
    place.parent.mkdir(parents=True, exist_ok=True)
    unfinished = place.with_suffix(f".{np.random.default_rng().integers(1 << 30)}.npz")
    np.savez(unfinished, low=kept.low, values=kept.values)
    unfinished.replace(place)
    return kept


def on_left(points: np.ndarray) -> np.ndarray:
    return points * np.where(points[:, :1] < 0, (-1, 1, 1), 1)


def turn_of(points: np.ndarray, back: float = 0.0) -> np.ndarray:
    """The way round the body, 0 in front, its left half more than 0."""
    return np.arctan2(points[:, 0], -(points[:, 1] - back))


class Wearer:
    """A build to dress: its skin, and what is needed to lay cloth over it."""

    def __init__(self, build: Build) -> None:
        self.build = build
        clay = Clay(body.body(build))
        self.skin = kept_skin(build, clay)
        self.bones = tuple(build.bones)
        self.follow = follows(clay, build.bones)
        shoulder, elbow, wrist = (build.at(bone) for bone in ("upperarm_l", "lowerarm_l", "hand_l"))
        self.arm = np.array([shoulder, elbow, wrist, build.tip("middle_03_l")])
        self.lengths = np.linalg.norm(np.diff(self.arm, axis=0), axis=-1)

    def over(self, grow: float, paint: str, low: tuple[float, float, float], high: tuple[float, float, float], folds: Relief | None = None, ends: Reach | None = None, **more: object) -> Form:
        """Cloth lying this far off the skin, and folded further, within a box and as far as `ends` lets it."""
        lowest, highest = np.array(low, np.float32), np.array(high, np.float32)

        def distance(points: np.ndarray) -> np.ndarray:
            off = self.skin.distance(points) - grow
            if folds:
                off = off - folds(points)
            boxed = np.maximum(off, np.maximum(lowest - points, points - highest).max(-1))
            return np.maximum(boxed, ends(points)) if ends else boxed

        return Form(distance, lowest, highest, self.bones, paint, follow=self.follow, **more)

    def down_arm(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """How far along an arm each point is, in metres from its shoulder, and how far from the arm's middle line."""
        left = on_left(points)
        best, along_best = np.full(len(points), 9.0), np.zeros(len(points))
        walked = 0.0
        for index, (start, end, long) in enumerate(zip(self.arm[:-1], self.arm[1:], self.lengths)):
            way = (end - start) / long
            along = (left - start) @ way
            held = np.clip(along, 0 if index else -0.2, long if index < 2 else long + 0.2)
            away = np.linalg.norm(left - start - held[:, None] * way, axis=-1)
            nearer = away < best
            best, along_best = np.where(nearer, away, best), np.where(nearer, walked + held, along_best)
            walked += long
        return along_best, best

    def arm_end(self, share: float, ragged: float = 0.0, wide: float = 0.075) -> Reach:
        """Ends a sleeve after this share of the arm: 1 is the elbow, 2 the wrist."""
        whole = self.lengths[0] * min(share, 1) + self.lengths[1] * max(share - 1, 0)

        def past(points: np.ndarray) -> np.ndarray:
            along, away = self.down_arm(points)
            torn = ragged * tatters(np.arctan2(points[:, 1], points[:, 2]) * 2.2 + points[:, 0] * 3) if ragged else 0
            # Past the elbow all that is near the arm is the arm, thumb and all; before it the ribs are near too.
            on_arm = away < np.where(along > self.lengths[0] * 0.8, 0.17, wide)
            return np.where(on_arm & (along > 0.02), along - whole + torn, -9.0)

        return past


def neck_opening(build: Build, wide: float, deep: float) -> Reach:
    """An opening for the neck, close to it at the nape: this much wider than the neck, and cut this deep in front."""
    foot, up = build.neck_ring
    half = build.shape.neck[0] + wide + 0.010
    front, side, nape = 0.020 - 0.93 * deep, -0.012 - 0.6 * wide, -0.010 - 0.25 * wide

    def inside(points: np.ndarray) -> np.ndarray:
        ahead = np.cos(turn_of(points, foot[1]))
        forward, behind = np.maximum(ahead, 0) ** 1.5, np.maximum(-ahead, 0) ** 1.5
        edge = side + (front - side) * forward + (nape - side) * behind
        # Over the shoulders, which are nearly level, its width ends it; up the steep nape and down the breast, its height.
        hole = half + 0.040 * forward + 0.030 * behind
        return melted((points - foot) @ up - edge, hole - np.hypot(points[:, 0], points[:, 1] - foot[1]), 0.030)

    return inside


def tatters(along: np.ndarray, seed: int = 0) -> np.ndarray:
    """A torn edge, 0 to 1: how high each place along it (in tears) is torn, some tears deep and most shallow."""
    tear = np.floor(along)
    share = np.abs(along - tear - 0.5) * 2
    deep = random_at(np.stack([tear, tear * 0 + seed, tear * 0], -1), seed) ** 2.2
    return (1 - share) ** 1.3 * (0.15 + 0.85 * deep)


def either(*ends: Reach) -> Reach:
    return lambda points: np.maximum.reduce([end(points) for end in ends])


def above(high: float) -> Reach:
    return lambda points: points[:, 2] - high


def below(low: float) -> Reach:
    return lambda points: low - points[:, 2]


@dataclass(frozen=True)
class Skirt:
    """A bell of cloth hanging from the waist: how wide it is at each height, and its folds."""

    build: Build
    top: float
    hem: float
    flare: float
    """How much wider than the hips it is at its hem, in metres."""
    folds: int = 11
    deep: float = 0.016
    """How deep the folds are at the hem, in metres."""
    torn: float = 0.0
    """How high its hem is torn, in metres."""
    seed: int = 3
    floor: float = 0.0
    """How low the one skirt that all are cut to ends: one with a higher hem is as wide as that at its height."""
    loose: float = 0.0
    """How far off that skirt it hangs, in metres, for what is worn over another."""

    def radius(self, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """How far from its middle each point is, and the skirt's surface is there."""
        x, y, z = points.T
        hips = self.build.at("thigh_l")[2] + 0.02
        waist_wide, waist_back, waist_deep = self.build.ring(self.top)
        hip_wide, hip_back, hip_deep = self.build.ring(hips)
        thick = self.build.shape.limbs
        fall = np.clip((self.top - z) / max(self.top - hips, 1e-3), 0, 1)
        fall = fall * fall * (3 - 2 * fall)
        low = np.clip((hips - z) / (hips - self.floor), 0, 1.1)
        middle = waist_back + (hip_back - waist_back) * fall + 0.004 * low
        wide = waist_wide + 0.012 + (hip_wide + 0.026 * thick - waist_wide) * fall + self.flare * low
        depth = waist_deep + 0.012 + (hip_deep + 0.034 * thick - waist_deep) * fall + self.flare * 1.05 * low
        turn = np.arctan2(x / wide, -(y - middle) / depth)
        surface = 1 / np.sqrt((np.sin(turn) / wide) ** 2 + (np.cos(turn) / depth) ** 2)
        way = np.arctan2(x, -(y - middle))
        pleat = np.sin(way * self.folds + 1.6 * np.sin(way * 3 + self.seed) + 2.2 * z) + 0.35 * np.sin(way * self.folds * 1.9 + 4 * z + self.seed)
        surface = surface + self.deep * (0.10 + 0.90 * low) * fall * pleat + 0.010 * (cloudy(points * (1, 1, 0.4), 0.10, self.seed) - 0.5) * fall
        return np.hypot(x, y - middle), surface + self.loose

    def hem_at(self, points: np.ndarray) -> np.ndarray:
        way = np.arctan2(points[:, 0], -points[:, 1])
        return self.hem + self.torn * tatters(way * 26 / (2 * np.pi) + 1.1 * np.sin(way * 2 + self.seed), self.seed)

    def form(self, paint: str) -> Form:
        """The whole bell as one lump; its inside is never kept, see `within`."""
        wide = self.build.ring(self.build.at("thigh_l")[2])[0] + self.flare + 0.09

        def distance(points: np.ndarray) -> np.ndarray:
            out, surface = self.radius(points)
            return np.maximum.reduce([(out - surface) * 0.92, self.hem_at(points) - points[:, 2], points[:, 2] - self.top])

        return Form(distance, np.array((-wide, -wide - 0.03, self.hem - 0.01), np.float32), np.array((wide, wide, self.top + 0.01), np.float32), ("pelvis", "thigh_l", "calf_l", "thigh_r", "calf_r"), paint, follow=self.swing)

    def within(self, points: np.ndarray, deep: float = 0.003) -> np.ndarray:
        """Which places lie inside the bell, deeper than this under its cloth."""
        out, surface = self.radius(points)
        return (out - surface < -deep) & (points[:, 2] < self.top - 0.012)

    def swing(self, points: np.ndarray) -> np.ndarray:
        """It hangs from the hips and, right under them, lies on the thighs, so that a raised knee lifts it rather than coming through; from the knees down it goes halfway with the shins."""
        hips, knee = self.build.at("thigh_l")[2], self.build.at("calf_l")[2]
        z = points[:, 2]
        legs = 0.97 * rise(z, hips + 0.05, hips - 0.09)
        shins = 0.50 * rise(z, knee + 0.05, knee - 0.28)
        left = rise(points[:, 0], -0.07, 0.07)
        return np.stack([1 - legs, legs * (1 - shins) * left, legs * shins * left, legs * (1 - shins) * (1 - left), legs * shins * (1 - left)], -1)
