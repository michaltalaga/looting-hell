"""The people the gate of Hell has taken: bare, spent, their faces hidden, sunk in its mud to the waist and grown together with it."""
import sys
from collections.abc import Callable
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import numpy as np
from scipy import ndimage

from forms import Clay, Form, Vector, unit
from paint import rise
from part import turned

PIPELINE = Path(__file__).parent.parent
WARDROBE = PIPELINE.parent / "game" / "public" / "models" / "wardrobe"
# The readers of the figures' models come last, as both folders have files of the same names.
sys.path += [str(PIPELINE / "pixel"), str(PIPELINE / "dressed")]
from glb import Glb
from outfit import layers_of
from skeleton import Skeleton

SKIN = "taken_skin"
BLOCK = 0.014
"""The size of the blocks a body is measured in, in metres."""
ROOM = 26
"""How many of them are kept free round it."""
GROWN = 0.24
"""How far off the mud starts to rise to a body, in metres."""
BURIED = ("calf_", "foot_", "ball_")
"""The bones drawn up to nothing at the knee, deep in the mud: legs that long would come out in a hole behind them."""
ARM = {"upperarm": 0.08, "lowerarm": 0.058, "hand": 0.05}
"""An arm's bones, and how far off the mud the middle of each lies at its end, in metres."""
SHORT_NECK = 0.6
"""How long the neck is between raised shoulders, as a share of its length at rest."""
RIB, KNOB, GAUNT = 0.05, 0.038, 0.006
"""How far apart ribs and the backbone's knobs are, and how far they stand out, in metres."""
ON_BODY, BODY_WORTH = 0.12, 5.0
"""How near to a body the hill is cut to finer triangles, in metres, and how many times finer."""


@dataclass(frozen=True)
class Taken:
    """Somebody in the mud: where on the hill, and how they lie."""

    at: tuple[float, float]
    """Where their chest is, across the hill and up it, in metres."""
    turn: float
    """How far their head is turned from straight down the hill to the viewer's right, in degrees."""
    left: tuple[tuple[float, float, float], tuple[float, float, float]]
    """Which ways their left upper arm and forearm hang, across the hill, to its back and up, until the mud holds them."""
    right: tuple[tuple[float, float, float], tuple[float, float, float]]
    build: str = "man"
    head: str = "head-old"
    bent: float = 14
    """How far each joint of the back is bent forward, in degrees."""
    neck: float = 55
    """How far the head hangs, in degrees."""
    aside: float = 0
    """How far the head is turned to its own left, in degrees."""
    hips: float = 78
    """How far the legs are bent from the back, straight into the hill, in degrees."""
    out: float = 0.2
    """How far the chest's middle is out of the mud, in metres."""
    size: float = 2.9
    """How many times larger than life."""


TAKEN: tuple[Taken, ...] = (
    # Along the left brow.
    Taken((-9.6, 14.3), 40, ((0.5, -0.2, -0.8), (0.3, -0.1, -0.9)), ((-0.4, -0.3, -0.8), (-0.1, -0.2, -1))),
    Taken((-7.0, 15.6), 65, ((0.9, -0.2, -0.1), (0.7, -0.3, -0.6)), ((-0.2, -0.4, -0.8), (-0.3, -0.1, -0.9)), "woman", "head-young"),
    Taken((-3.4, 15.4), -20, ((0.5, -0.3, -0.7), (0.1, -0.1, -1)), ((-0.7, -0.3, -0.5), (-0.5, -0.1, -0.9))),
    # Along the right brow.
    Taken((3.6, 15.4), -50, ((0.2, -0.4, -0.9), (0.1, -0.1, -1)), ((-0.9, -0.2, -0.2), (-0.4, -0.2, -0.9))),
    Taken((6.8, 15.6), -15, ((0.7, -0.3, -0.5), (0.5, -0.1, -0.8)), ((-0.5, -0.3, -0.7), (0, -0.1, -1)), "woman", "head-young"),
    Taken((10.2, 13.9), 35, ((0.8, -0.2, -0.5), (0.5, 0, -0.9)), ((-0.2, -0.4, -0.9), (0.2, -0.2, -1))),
    # One under each eye.
    Taken((-8.6, 9.4), 60, ((0.8, -0.2, -0.5), (0.2, -0.3, -0.9)), ((-0.1, -0.4, -0.9), (0.4, -0.2, -0.9))),
    Taken((8.8, 9.2), -45, ((0.4, -0.4, -0.8), (0.6, -0.1, -0.8)), ((-0.7, -0.2, -0.6), (-0.2, -0.2, -1)), "woman", "head-young"),
    # Over the edge of the mouth.
    Taken((-3.2, 8.3), -35, ((0.6, -0.3, -0.7), (0.5, -0.1, -0.8)), ((-0.6, -0.4, -0.6), (0.1, -0.2, -1))),
    Taken((2.1, 9.3), 25, ((0.6, -0.4, -0.6), (0.2, -0.1, -1)), ((-0.4, -0.4, -0.8), (0.0, -0.1, -1)), "woman", "head-young"),
    Taken((4.7, 7.6), 40, ((0.7, -0.3, -0.6), (0.3, 0, -1)), ((-0.3, -0.4, -0.9), (-0.2, 0, -1))),
    # One on top, whom nobody sees until they are near.
    Taken((-0.6, 18.0), 75, ((0.9, -0.3, -0.3), (0.2, -0.6, -0.7)), ((-0.6, -0.5, -0.5), (0.3, -0.7, -0.6))),
)


def people(hill: list[Form]) -> list[Form]:
    """Everybody, laid on the hill where they were taken."""
    clay = Clay(hill)
    return [laid(taken, clay) for taken in TAKEN]


def attention(crowd: list[Form]) -> Callable[[np.ndarray], np.ndarray]:
    """Says of each place of the hill how many more triangles it is worth for a body there."""

    def worth(points: np.ndarray) -> np.ndarray:
        away = np.min([body.distance(points) for body in crowd], 0)
        return np.where(away < ON_BODY, BODY_WORTH, 1.0)

    return worth


@dataclass(frozen=True)
class Rest:
    """The mud under a body: its chest's place there, the body's own axes, and how many times larger than life it is."""

    hill: Clay
    chest: np.ndarray
    axes: np.ndarray
    size: float

    def held(self, start: np.ndarray, way: Vector, long: float, thick: float) -> np.ndarray:
        """The way a limb goes from `start`, all from the chest and in the body's own size, once the mud holds its end up or it has sunk down to it."""
        end = self.there(start) + long * self.size * unit(way)
        for _ in range(4):
            off = self.hill.distance(end[None], 3.0)[0] - thick * self.size
            end = end - self.hill.outward(end[None], 0.1)[0] * off
            end = self.there(start) + long * self.size * unit(end - self.there(start))
        return self.axes.T @ unit(end - self.there(start))

    def there(self, own: np.ndarray) -> np.ndarray:
        return self.chest + self.axes @ own * self.size


def laid(taken: Taken, hill: Clay) -> Form:
    """A body lying where it was taken, its chest to the mud."""
    on = surface_under(hill, taken.at)
    out = hill.outward(on[None], 0.6)[0]
    down = unit(np.array((0, 0, -1), np.float32) - out * -out[2])
    turn = np.radians(taken.turn)
    # Down the hill, turned to the viewer's right; the chest to the mud.
    ahead = np.cos(turn) * down + np.sin(turn) * unit(np.cross(down, out) * (1 if np.cross(down, out)[0] > 0 else -1))
    axes = np.stack([np.cross(ahead, -out), ahead, -out], -1).astype(np.float32)
    chest = on + out * taken.out * taken.size
    lies = Rest(hill, chest, axes, taken.size)
    field, corner = measured(taken, lies)
    reach = np.array(field.shape) * BLOCK

    def distance(points: np.ndarray) -> np.ndarray:
        own = ((points - chest) @ axes / taken.size - corner) / BLOCK
        inside = np.clip(own, 0, np.array(field.shape) - 1)
        away = np.linalg.norm(own - inside, axis=-1) * BLOCK
        return ((ndimage.map_coordinates(field, inside.T, order=1) + away) * taken.size).astype(np.float32)

    corners = np.array([corner + reach * np.array(ends) for ends in np.ndindex(2, 2, 2)], np.float32) * taken.size @ axes.T + chest
    return Form(distance, corners.min(0), corners.max(0), ("prop",), SKIN, melt=GROWN)


def surface_under(hill: Clay, at: tuple[float, float]) -> np.ndarray:
    """Where a line from the front meets the hill at this place."""
    depths = np.arange(-12, 6, 0.05, dtype=np.float32)
    line = np.stack([np.full(len(depths), at[0], np.float32), depths, np.full(len(depths), at[1], np.float32)], -1)
    return line[np.argmax(hill.distance(line, 0.5) < 0)]


def measured(taken: Taken, lies: Rest) -> tuple[np.ndarray, np.ndarray]:
    """How far every block of the space about a posed body is from its skin, less than 0 inside, and the first block's corner, both from its chest."""
    points, triangles, gaunt = posed(taken, lies)
    shares = spread_on(points[triangles])
    spots, bumps = (np.einsum("sc,tc...->st...", shares, values[triangles]).reshape(-1, *values.shape[1:]) for values in (points, gaunt))
    corner = points.min(0) - ROOM * BLOCK
    held = tuple(((spots - corner) / BLOCK).astype(int).T)
    shape = np.ceil((points.max(0) - corner) / BLOCK).astype(int) + ROOM
    count, bump = np.zeros(shape, np.float32), np.zeros(shape, np.float32)
    np.add.at(count, held, 1)
    np.add.at(bump, held, bumps)
    solid = ndimage.binary_erosion(ndimage.binary_fill_holes(ndimage.binary_dilation(count > 0, iterations=2)), iterations=2)
    away = ndimage.distance_transform_edt(~solid) - ndimage.distance_transform_edt(solid)
    bump = ndimage.gaussian_filter(bump, 1) / np.maximum(ndimage.gaussian_filter(count, 1), 1e-3)
    return ndimage.gaussian_filter(away.astype(np.float32), 0.7) * BLOCK - bump, (corner + BLOCK / 2).astype(np.float32)


def spread_on(corners: np.ndarray) -> np.ndarray:
    """Shares of a triangle's corners that give spots all over it, closer together than a block on the largest of these."""
    steps = int(np.ceil(np.linalg.norm(corners - np.roll(corners, 1, 1), axis=-1).max() / BLOCK * 1.5))
    return np.array([(one, other, steps - one - other) for one in range(steps + 1) for other in range(steps + 1 - one)]) / steps


@cache
def body(build: str, head: str) -> tuple[Skeleton, list]:
    folder = WARDROBE / build
    bare = Glb(folder / "body.glb")
    bones = Skeleton.of(bare)
    return bones, [layer for name, glb in (("body", bare), (head, Glb(folder / f"{head}.glb"))) for layer in layers_of(name, glb, {}, set(), {}, bones.names)]


def posed(taken: Taken, lies: Rest) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """The body's points in its pose, from its chest, its triangles, and how far its bones stand out at each point."""
    bones, layers = body(taken.build, taken.head)
    places = placed_bones(bones, taken, lies)
    points, triangles, gaunt, first = [], [], [], 0
    for layer in layers:
        moved = np.einsum("bij,nj->bni", places[:, :3, :3], layer.points) + places[:, None, :3, 3]
        points.append(np.einsum("nk,nkx->nx", layer.weights, moved[layer.joints, np.arange(len(layer.points))[:, None]]))
        triangles.append(layer.triangles + first)
        gaunt.append(starved(layer.points, layer.normals))
        first += len(layer.points)
    return np.concatenate(points), np.concatenate(triangles), np.concatenate(gaunt)


def starved(points: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """How far a starved body's ribs and backbone stand out of it, at places of its skin at rest, in metres."""
    x, y, _ = points.T
    trunk = rise(y, 1.02, 1.12) * rise(y, 1.42, 1.34) * rise(np.abs(x), 0.19, 0.15)
    ribs = np.sin((y + 0.35 * np.abs(x)) * 2 * np.pi / RIB) * rise(np.abs(x), 0.02, 0.05)
    knobs = (1 + np.sin(y * 2 * np.pi / KNOB)) * rise(np.abs(x), 0.022, 0.0) * rise(normals[:, 2], -0.3, -0.7)
    return trunk * GAUNT * (ribs + knobs)


def placed_bones(bones: Skeleton, taken: Taken, lies: Rest) -> np.ndarray:
    """What takes a point of the body at rest to its place in the pose, by each bone; the chest is its middle."""
    rest: dict[str | None, np.ndarray] = {name: bones.place_of(joint)[:3, 3] for joint, name in enumerate(bones.names)}
    lines = bones.lines()
    parent = {bones.nodes[child]["name"]: node["name"] for node in bones.nodes for child in node.get("children", [])}
    hung = {f"{bone}_{side}": (ways[min(step, 1)], thick) for side, ways in (("l", taken.left), ("r", taken.right)) for step, (bone, thick) in enumerate(ARM.items())}
    bent = {"spine_02": (taken.bent, 0, 0), "spine_03": (taken.bent, 0, 0), "neck_01": (taken.neck / 2, taken.aside / 2, 0), "head": (taken.neck / 2, taken.aside / 2, 0)}
    bent |= {f"thigh_{side}": (-taken.hips, 0, 0) for side in "lr"}
    # The chest lies as it was laid, so what hangs from it below is bent into the mud.
    turns: dict[str | None, np.ndarray] = {None: turned((-2 * taken.bent, 0, 0))}
    spots: dict[str | None, np.ndarray] = {None: np.zeros(3)}
    for name in bones.names:
        above = parent.get(name) if parent.get(name) in rest else None
        turn = turns[above]
        spots[name] = spots[above] + turn @ (rest[name] - rest.get(above, np.zeros(3))) * (SHORT_NECK if name in ("neck_01", "head") else 1)
        if name in hung:
            bone = lines[name][1] - lines[name][0]
            way, thick = hung[name]
            turn = between(turn @ unit(bone), lies.held(spots[name] - spots["spine_03"], way, float(np.linalg.norm(bone)), thick)) @ turn
        elif name in bent:
            turn = turn @ turned(bent[name])
        turns[name] = turn
    found = np.tile(np.eye(4), (len(bones.names), 1, 1))
    for place, name in enumerate(bones.names):
        if name.startswith(BURIED):
            found[place, :3, :3] = 0
            found[place, :3, 3] = spots[f"calf_{name[-1]}"] - spots["spine_03"]
            continue
        found[place, :3, :3] = turns[name]
        found[place, :3, 3] = spots[name] - turns[name] @ rest[name] - spots["spine_03"]
    return found


def between(one: np.ndarray, other: np.ndarray) -> np.ndarray:
    """The least turn that takes one way to another."""
    axis, cosine = np.cross(one, other), float(one @ other)
    cross = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + cross + cross @ cross / max(1 + cosine, 1e-6)
