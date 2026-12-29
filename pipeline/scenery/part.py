"""The parts a grim prop is put together from: meshes that remember where each of their points was before anything bent them, so that wood keeps its grain and iron its scratches wherever they end up."""
import math
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field, replace
from typing import Any

import numpy as np

from forms import Clay, smooth, unit

Vector = Sequence[float] | np.ndarray
Line = Sequence[Vector] | np.ndarray
"""Places one after another."""
BOUNDLESS = 9.0
"""Half the size of what has no edges that way, in metres."""


@dataclass(frozen=True)
class Loose:
    """How a cloth is free to move, for the game to have the wind move it (`pipeline/camp/wind.py`)."""

    far: np.ndarray
    """How far each of its points is from where it is held, in metres along the cloth."""
    way: np.ndarray
    """Where it streams to from its pole, or the way it swings off what it hangs on; level, one long."""
    streams: bool
    """Whether it is held by its side, as a flag on a pole is, and not by its top."""


@dataclass(frozen=True)
class Part:
    """One piece of a prop. Its own axes: x along its grain, y across it, z out of its face."""

    points: np.ndarray
    """Where its points stand, in metres: x to the prop's right as seen from behind it, y to its back, z up."""
    own: np.ndarray
    """The same points on its own axes, before it was put in its place, bent or broken."""
    faces: tuple[tuple[int, ...], ...]
    uvs: tuple[np.ndarray, ...]
    """Each face's corners laid flat, in metres."""
    charts: np.ndarray
    """Which flat patch each face lies in."""
    axes: np.ndarray
    """Each face's own axes where it stands, as columns."""
    paint: str
    half: tuple[float, float, float] = (BOUNDLESS, BOUNDLESS, BOUNDLESS)
    """Half its size along its own axes, which tells how near a spot is to an edge."""
    seed: int = 0
    rounded: float = 0.0
    """How far its edges are worn round, in metres."""
    smooth: bool = False
    clay: Clay | None = None
    """What it was drawn from, on its own axes, if it was sculpted."""
    scale: float = 1.0
    """How much larger it stands than on its own axes."""
    fineness: float = 1.0
    """How much finer than the rest it is painted."""
    blend: float = 0.01
    """Over how far the paints of what it was sculpted from pass into one another, in metres on its own axes."""
    loose: Loose | None = None
    """How the wind may move it, if it is cloth that hangs free."""

    def but(self, **changes: Any) -> "Part":
        return replace(self, **changes)


@dataclass
class Prop:
    """A whole prop, ready to be painted."""

    parts: list[Part]
    side: int = 512
    """Its pictures' width and height, in points."""
    warp: Callable[[np.ndarray], np.ndarray] | None = None
    """Bends the whole of it, so that nothing old stands straight."""
    mud: float = 0.35
    """How high earth has splashed up it, in metres."""
    moss: float = 0.0
    """How much moss grows on what faces the sky, from 0 to 1."""
    shade_reach: float = 0.5
    """From how far off things shade each other, in metres."""
    stains: tuple["Stain", ...] = field(default_factory=tuple)
    from_below: bool = False
    """Whether the player also looks up at it, as at what stands on a hill: its ceilings show then."""
    hole: tuple[float, float] | None = None
    """How far the hole in the ground that it lines reaches from its middle, to either side and to either end, in metres; None for what stands on the ground."""
    hole_at: tuple[float, float] = (0.0, 0.0)
    """Where that hole's middle is."""
    comes_apart: bool = False
    """Whether its parts are also seen one without another: none of them then hides or shades anything of the others."""
    keeps_middle: bool = False
    """Whether it stands about the middle it was made round, rather than about that of all it covers."""
    places: tuple["Stand", ...] = field(default_factory=tuple)
    """Where the game may stand things in it, such as relics, in the order they are filled."""


@dataclass(frozen=True)
class Stand:
    """Room for a thing in a prop: the middle of the floor it stands on, and how wide, tall and deep it may be, in metres."""

    at: Vector
    wide: float
    tall: float
    deep: float
    opening: tuple[float, float, float]
    """What it is seen through, such as a window: how wide and tall that is, and how far before the middle of the floor."""


@dataclass(frozen=True)
class Stain:
    """Something spilt, wiped or burnt over a place, whatever is there."""

    kind: str
    """`blood` or `soot`."""
    at: Vector
    size: Vector
    """How far it reaches along the prop's own x, y and z, in metres."""


def turned(degrees: Vector) -> np.ndarray:
    """Axes turned about x, then y, then z, as columns."""
    x, y, z = (math.radians(angle) for angle in degrees)
    about_x = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    about_y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    about_z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return (about_z @ about_y @ about_x).astype(np.float32)


def along(way: Vector, face: Vector = (0, -1, 0)) -> np.ndarray:
    """Axes with x along a way and z as near as can be to where its face looks."""
    first = unit(way)
    out = np.array(face, np.float32) - first * float(np.dot(face, first))
    if np.linalg.norm(out) < 1e-3:
        out = np.array((1, 0, 0), np.float32) - first * first[0]
    third = unit(out)
    return np.stack([first, np.cross(third, first), third], -1).astype(np.float32)


def moved(part: Part, by: Vector = (0, 0, 0), turn: np.ndarray | None = None, about: Vector = (0, 0, 0)) -> Part:
    """A part, or what is made of it, turned about a place and then moved."""
    turn = np.eye(3, dtype=np.float32) if turn is None else turn
    middle = np.array(about, np.float32)
    loose = part.loose and replace(part.loose, way=turn @ part.loose.way)
    return part.but(points=((part.points - middle) @ turn.T + middle + np.array(by, np.float32)).astype(np.float32), axes=(turn @ part.axes).astype(np.float32), loose=loose)


def all_moved(parts: Sequence[Part], by: Vector = (0, 0, 0), turn: np.ndarray | None = None, about: Vector = (0, 0, 0)) -> list[Part]:
    return [moved(part, by, turn, about) for part in parts]


def larger(part: Part, times: float) -> Part:
    """A part made this many times larger about the prop's middle."""
    loose = part.loose and replace(part.loose, far=part.loose.far * times)
    grown = part.but(points=part.points * times, uvs=tuple(patch * times for patch in part.uvs), loose=loose)
    return grown.but(scale=part.scale * times) if part.clay else grown.but(own=part.own * times, half=tuple(side * times for side in part.half))


def warped(part: Part, warp: Callable[[np.ndarray], np.ndarray]) -> Part:
    """A part bent with the whole prop; what was sculpted keeps its shape and only goes along."""
    if part.clay is None:
        return part.but(points=warp(part.points).astype(np.float32))
    middle = part.points.mean(0, keepdims=True)
    step = 0.02
    slopes = np.stack([(warp(middle + step * axis) - warp(middle - step * axis))[0] / (2 * step) for axis in np.eye(3, dtype=np.float32)], -1)
    left, _, right = np.linalg.svd(slopes)
    turn = (left @ right).astype(np.float32)
    return part.but(points=((part.points - middle) @ turn.T + warp(middle)).astype(np.float32), axes=(turn @ part.axes).astype(np.float32))


def tube(line: np.ndarray, rings: np.ndarray, paint: str, faces_out: np.ndarray, ends: tuple[bool, bool] = (True, True), smooth_skin: bool = True, **more: Any) -> Part:
    """A skin round a line: `rings` holds, for each point of the line, its corners' places across it (y and z on its own axes). `faces_out` is the way its z axis looks at each point of the line."""
    count, corners = rings.shape[:2]
    lengths = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=-1))])
    ways = np.gradient(line, axis=0)
    axes = np.stack([along(way, face) for way, face in zip(ways, faces_out)])
    points = line[:, None] + rings[..., :1] * axes[:, None, :, 1] + rings[..., 1:] * axes[:, None, :, 2]
    own = np.concatenate([np.broadcast_to((lengths - lengths[-1] / 2)[:, None, None], (count, corners, 1)), rings], -1)
    round_it = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([rings, rings[:, :1]], 1), axis=1), axis=-1).max(0))])
    faces, uvs, charts, face_axes = [], [], [], []
    for ring in range(count - 1):
        for corner in range(corners):
            after = (corner + 1) % corners
            faces.append((ring * corners + corner, ring * corners + after, (ring + 1) * corners + after, (ring + 1) * corners + corner))
            uvs.append(np.array([(lengths[ring], round_it[corner]), (lengths[ring], round_it[corner + 1]), (lengths[ring + 1], round_it[corner + 1]), (lengths[ring + 1], round_it[corner])], np.float32))
            charts.append(0)
            face_axes.append(axes[ring])
    for wanted, ring, chart in ((ends[0], 0, 1), (ends[1], count - 1, 2)):
        if wanted and np.abs(rings[ring]).max() > 1e-4:
            order = range(corners - 1, -1, -1) if ring == 0 else range(corners)
            faces.append(tuple(ring * corners + corner for corner in order))
            uvs.append(np.array([rings[ring, corner] for corner in order], np.float32))
            charts.append(chart)
            face_axes.append(axes[ring])
    return Part(points.reshape(-1, 3).astype(np.float32), own.reshape(-1, 3).astype(np.float32), tuple(faces), tuple(uvs), np.array(charts), np.array(face_axes, np.float32), paint, smooth=smooth_skin, **more)


def pole(points: Line, radii: Vector, paint: str, sides: int = 6, rounds: int = 1, seed: int = 0, rough: float = 0.0, **more: Any) -> Part:
    """A round thing along a line, as thick as given at each point; `rounds` steps between each two make the line a curve, and `rough` is how uneven it is, as a share of its thickness."""
    line = smooth(np.array(points, np.float32), rounds)
    thick = smooth(np.array(radii, np.float32)[:, None], rounds)[:, 0]
    rng = np.random.default_rng(seed)
    angles = np.linspace(0, 2 * np.pi, sides, endpoint=False) + rng.uniform(0, 1)
    uneven = 1 + rough * rng.uniform(-1, 1, (len(line), sides))
    rings = np.stack([np.cos(angles) * uneven, np.sin(angles) * uneven], -1) * np.maximum(thick, 0)[:, None, None]
    face = np.array((0.31, -0.95, 0.07), np.float32)
    return tube(line, rings, paint, np.broadcast_to(face, line.shape), seed=seed, **more)


def lathe(profile: Sequence[tuple[float, float]], paint: str, sides: int = 12, at: Vector = (0, 0, 0), turn: np.ndarray | None = None, seed: int = 0, rough: float = 0.0, smooth_skin: bool = True, **more: Any) -> Part:
    """A round thing turned about an upright axis: its radius and height, from one end to the other; its grain runs up it."""
    outline = np.array(profile, np.float32)
    rng = np.random.default_rng(seed)
    angles = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    uneven = 1 + rough * rng.uniform(-1, 1, (len(outline), sides))
    points = np.stack([outline[:, :1] * np.cos(angles) * uneven, outline[:, :1] * np.sin(angles) * uneven, np.broadcast_to(outline[:, 1:], (len(outline), sides))], -1)
    lengths = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(outline, axis=0), axis=-1))])
    faces, uvs, charts, chart = [], [], [], 0
    for ring in range(len(outline) - 1):
        wide = max(outline[ring, 0], outline[ring + 1, 0])
        flat = abs(outline[ring + 1, 1] - outline[ring, 1]) < 0.35 * abs(outline[ring + 1, 0] - outline[ring, 0])
        chart = ring * 2
        for side in range(sides):
            after = (side + 1) % sides
            corners = [(ring, side), (ring, after), (ring + 1, after), (ring + 1, side)]
            corners = [corner for place, corner in enumerate(corners) if not (outline[corner[0], 0] < 1e-5 and place in (1, 3))]
            faces.append(tuple(row * sides + column for row, column in corners))
            if flat:
                uvs.append(np.array([points[row, column, :2] for row, column in corners], np.float32))
            else:
                uvs.append(np.array([(lengths[row], wide * (angles[column] if column >= side else 2 * np.pi)) for row, column in corners], np.float32))
            charts.append(chart)
    flat_points = points.reshape(-1, 3)
    axes = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], np.float32)  # Its own x is the axis it is turned about.
    own = flat_points @ axes
    place = np.eye(3, dtype=np.float32) if turn is None else turn
    return Part((flat_points @ place.T + np.array(at, np.float32)).astype(np.float32), own.astype(np.float32), tuple(faces), tuple(uvs), np.array(charts), np.broadcast_to(place @ axes, (len(faces), 3, 3)).astype(np.float32), paint, seed=seed, smooth=smooth_skin, **more)


def sheet(surface: np.ndarray, own: np.ndarray, paint: str, seed: int = 0, smooth_skin: bool = True, kept: np.ndarray | None = None, **more: Any) -> Part:
    """A skin with no thickness through a grid of points (rows, columns, 3), `own` where each lies when the sheet is flat; seen from both sides. `kept` says which of its squares are there."""
    rows, columns = surface.shape[:2]
    number = np.arange(rows * columns).reshape(rows, columns)
    faces, uvs, axes = [], [], []
    for row, column in np.ndindex(rows - 1, columns - 1):
        if kept is not None and not kept[row, column]:
            continue
        corners = [(row, column), (row + 1, column), (row + 1, column + 1), (row, column + 1)]
        faces.append(tuple(int(number[corner]) for corner in corners))
        uvs.append(np.array([own[corner][:2] for corner in corners], np.float32))
        across, down = surface[row, column + 1] - surface[row, column], surface[row + 1, column] - surface[row, column]
        flat_across, flat_down = own[row, column + 1] - own[row, column], own[row + 1, column] - own[row, column]
        # The way its own x and y run on it: solved from how the square's two sides were turned.
        turn = np.linalg.pinv(np.stack([flat_across[:2], flat_down[:2]]).astype(np.float64)) @ np.stack([across, down])
        first = unit(turn[0])
        third = unit(np.cross(turn[0], turn[1]))
        axes.append(np.stack([first, np.cross(third, first), third], -1))
    return Part(surface.reshape(-1, 3).astype(np.float32), own.reshape(-1, 3).astype(np.float32), tuple(faces), tuple(uvs), np.zeros(len(faces), np.int64), np.array(axes, np.float32), paint, seed=seed, smooth=smooth_skin, **more)


def panel(outline: Line, thick: float, paint: str, at: Vector = (0, 0, 0), axes: np.ndarray | None = None, seed: int = 0, rounded: float = 0.0, **more: Any) -> Part:
    """A flat piece cut to an outline, given counter-clockwise on its own x (across) and y (up), its face looking along its z; without `axes` it stands upright and looks to the front."""
    turn = np.stack([(1, 0, 0), (0, 0, 1), (0, -1, 0)], -1).astype(np.float32) if axes is None else axes
    shape = np.array(outline, np.float32)
    count = len(shape)
    own = np.concatenate([np.concatenate([shape, np.full((count, 1), depth, np.float32)], 1) for depth in (thick / 2, -thick / 2)])
    faces, uvs, charts = [tuple(range(count)), tuple(range(2 * count - 1, count - 1, -1))], [shape, shape[::-1]], [0, 1]
    along_it = 0.0
    for corner in range(count):
        after = (corner + 1) % count
        long = float(np.linalg.norm(shape[after] - shape[corner]))
        faces.append((corner, corner + count, after + count, after))
        uvs.append(np.array([(along_it, 0), (along_it, thick), (along_it + long, thick), (along_it + long, 0)], np.float32))
        charts.append(2)
        along_it += long
    half = tuple(np.abs(shape).max(0)) + (thick / 2,)
    return Part((own @ turn.T + np.array(at, np.float32)).astype(np.float32), own, tuple(faces), tuple(uvs), np.array(charts), np.broadcast_to(turn, (len(faces), 3, 3)).astype(np.float32), paint, half, seed, rounded, **more)
