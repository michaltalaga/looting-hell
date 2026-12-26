"""Lays a drawing of a figure's four sides back onto its 3D model: every point of the model's sheet takes its colour from the
side that sees it best. What no side sees keeps its own paint, brought to the drawing's colours round it."""
from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.optimize import least_squares
from scipy.spatial import cKDTree

from sides import SHEET, SIDES, VIEW, Figure, Side, drawn_flat

SHEET_POINTS = 1024
"""The model's new sheet is this many points a side."""
TRUST = {"front": 1.6, "back": 1.3}
"""How much more than another a side is asked about what two of them see: the front has the face, and lines drawn across the back meet there."""
SQUARELY = 4
"""How fast a side's word loses weight as the surface turns away from it."""
SEEN = 0.03
"""From this weight on, a point counts as seen."""
SHARED = 0.8
"""Only sides that see a point nearly as well as the best one have a say in it, or two drawings would blur each other."""
GROUND_LIKE = 14
"""How far a colour may be from the ground's there and still be ground."""
GROUND_BENDS = 3
"""The ground an AI paints is never quite plain: its colour changes over the picture as a polynomial of this degree."""
GROUND_SOME = 37
"""One in this many points of the ground says what colour it is."""
GROUND_LOOKS = 4
"""How often the ground is found again, each time by the colours of what was ground the time before."""
INK = 5
"""How far into the figure the dark line round it reaches, in points: it is not laid on, as the game draws one of its own."""
LINE = 4
"""How far the drawing's outline lies outside the model's, in points, as that line is drawn round it."""
BEHIND = 0.012
"""A point this far behind the nearest one, in metres, is hidden by it."""
SLIPPED = 30
"""How far a drawing may have slipped from its place, in points."""
STRETCHED = 0.08
"""How much larger or smaller than the model a side may be drawn, either way."""
STRAY = 6
"""An outline point further off than this, in points, tells less of where the drawing lies: a hem drawn longer moves nothing else."""
NEAR = 3
"""An outline this close to the other, in points, counts as lying on it: a thin bone's would otherwise hardly ever do."""
LEAST_ALIKE = 0.94
"""How much of a side of the model must have the drawing on it, and the other way round, or the drawing is of no use: a figure's own comes to 0.96 and more on every side, another one's to 0.92 at the most on some."""
AROUND = 24
"""How many seen points say how the drawing's colours differ from the paint round an unseen one."""
PAINT_APART = 250
"""Paint that differs by this much, of 255, is as far from a point as one a metre away."""


class DrawingSlipped(Exception):
    """A side of the drawing doesn't lie over the model."""


@dataclass(frozen=True)
class Lie:
    """How a side of the model lies in the picture: a point of its view is here, once stretched and moved, in points of the picture."""

    across: float
    down: float
    wider: float = 1
    higher: float = 1

    def of(self, places: np.ndarray) -> np.ndarray:
        return places * (self.wider, self.higher) + (self.across, self.down)


@dataclass(frozen=True)
class Word:
    """What one side says of the points asked about: their colours, and how much each counts."""

    colours: np.ndarray
    weights: np.ndarray


def laid_on(figure: Figure, drawing: Image.Image, places: dict[str, tuple[int, int]]) -> np.ndarray:
    """The figure's new sheet. `places` says how far each side's view was moved in the picture (`guide.py`)."""
    picture = np.array(drawing.convert("RGB"))
    if picture.shape[1::-1] != SHEET:
        raise ValueError(f"The drawing is {picture.shape[1::-1]}, not {SHEET}")
    is_figure = ndimage.binary_opening(~_ground(picture))
    points, normals, of_body, on_sheet = _points_of(figure)
    words = [_word_of(figure, side, picture, is_figure, places[side.name], points, normals) for side in SIDES]
    weights = np.stack([word.weights for word in words]) * of_body
    best = weights.max(0)
    shares = np.where(weights > best * SHARED, weights, 0)
    colours = (np.stack([word.colours for word in words]) * shares[..., None]).sum(0) / np.maximum(shares.sum(0), 1e-9)[:, None]
    paint = np.array(Image.fromarray(figure.model.picture(0)).resize((SHEET_POINTS, SHEET_POINTS), Image.Resampling.LANCZOS)).astype(np.float32)[on_sheet]
    seen = best > SEEN
    # Beside a sleeve in a breastplate's shade, the seen points of the sleeve say more than nearer ones of the steel.
    like = np.concatenate([points, paint / PAINT_APART], 1)
    _, near = cKDTree(like[seen]).query(like[~seen], k=AROUND)
    colours[~seen] = paint[~seen] + (colours[seen][near] - paint[seen][near]).mean(1)
    return _spread(np.clip(colours, 0, 255).astype(np.uint8), on_sheet)


def _points_of(figure: Figure) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Where each point of the sheet lies on the model and which way it faces, whether it is the body's (and not only an injury's), and which points of the sheet are any mesh's."""
    size = (SHEET_POINTS, SHEET_POINTS)
    placed = np.zeros((*size, 6), np.float32)
    is_body, is_any = np.zeros(size, bool), np.zeros(size, bool)
    for mesh in figure.meshes.values():
        filled, covered = drawn_flat(mesh.uvs * SHEET_POINTS, mesh.triangles, np.concatenate([mesh.points, mesh.normals], 1), size)
        fresh = covered & ~is_body
        placed[fresh] = filled[fresh]
        is_any |= covered
        if mesh is figure.body:
            placed[covered], is_body = filled[covered], covered
    points, normals = placed[is_any][:, :3], placed[is_any][:, 3:]
    return points, normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9), is_body[is_any], is_any


def _word_of(figure: Figure, side: Side, picture: np.ndarray, is_figure: np.ndarray, place: tuple[int, int], points: np.ndarray, normals: np.ndarray) -> Word:
    places, near = figure.seen(figure.body.points, side)
    depth, covered = drawn_flat(places, figure.body.triangles, near[:, None], VIEW, near)
    lie = _lie_of(is_figure, covered, place)
    view, drawn = (_view_of(of, lie) for of in (picture, is_figure))
    sure = ndimage.binary_erosion(drawn, iterations=INK) & ndimage.binary_erosion(covered, iterations=2)
    inside = _spread(view[sure], sure)
    spots, nearness = figure.seen(points, side)
    x, y = (np.clip(spots[:, axis].astype(int), 0, VIEW[axis] - 1) for axis in (0, 1))
    nearest = ndimage.minimum_filter(np.where(covered, depth[..., 0], np.inf), 3)[y, x]
    # Where nothing of the body is drawn round a point it lies past the edge, and nothing hides it.
    shown = nearness > np.where(np.isfinite(nearest), nearest, -np.inf) - BEHIND
    facing = np.clip(normals @ side.toward, 0, 1) ** SQUARELY * TRUST.get(side.name, 1)
    return Word(inside[y, x].astype(np.float32), np.where(shown, facing, 0))


def _lie_of(is_figure: np.ndarray, covered: np.ndarray, place: tuple[int, int]) -> Lie:
    """How a side of the model lies in the picture, by its outline: an AI keeps to the guide, but for a few points of slip and stretch."""
    outside = ndimage.distance_transform_edt(~is_figure) - ndimage.distance_transform_edt(is_figure) + LINE
    edge = np.argwhere(covered & ~ndimage.binary_erosion(covered))[:, ::-1].astype(np.float64)
    middle = edge.mean(0)

    def lie(moved: np.ndarray) -> Lie:
        slip, stretch = moved[:2] * SLIPPED, moved[2:] * STRETCHED
        return Lie(*(np.array(place) + slip - middle * stretch), *(1 + stretch))

    def off(moved: np.ndarray) -> np.ndarray:
        return ndimage.map_coordinates(outside, lie(moved).of(edge).T[::-1], order=1, mode="nearest")

    found = lie(least_squares(off, np.zeros(4), bounds=(-1, 1), loss="soft_l1", f_scale=STRAY, diff_step=0.02).x)
    drawn = _view_of(is_figure, found) & ndimage.binary_dilation(covered, iterations=SLIPPED)
    alike = min(_share_near(covered, drawn, NEAR), _share_near(drawn, covered, LINE + NEAR))
    if alike < LEAST_ALIKE:
        raise DrawingSlipped(f"Only {alike:.0%} of the drawing lies over the model")
    return found


def _share_near(shape: np.ndarray, other: np.ndarray, near: int) -> float:
    """How much of a shape lies on another one, or this near it."""
    return (ndimage.distance_transform_edt(~other)[shape] <= near).mean()


def _view_of(picture: np.ndarray, lie: Lie) -> np.ndarray:
    """A side's view cut out of the picture, with nothing in it past the picture's edges."""
    down, across = np.mgrid[: VIEW[1], : VIEW[0]]
    x, y = np.moveaxis(np.rint(lie.of(np.stack([across, down], -1))).astype(int), -1, 0)
    is_in = (x >= 0) & (x < picture.shape[1]) & (y >= 0) & (y < picture.shape[0])
    view = np.zeros((*is_in.shape, *picture.shape[2:]), picture.dtype)
    view[is_in] = picture[y[is_in], x[is_in]]
    return view


def _ground(picture: np.ndarray) -> np.ndarray:
    """Where the picture shows its ground: of the colour along its edge, changing slowly over the picture, and joined to it."""
    high, wide = picture.shape[:2]
    down, across = np.meshgrid(np.linspace(-1, 1, high), np.linspace(-1, 1, wide), indexing="ij")
    bends = np.stack([across**i * down**j for i in range(GROUND_BENDS + 1) for j in range(GROUND_BENDS + 1 - i)], -1).astype(np.float32)
    rim = np.concatenate([picture[:6].reshape(-1, 3), picture[-6:].reshape(-1, 3)])
    ground = _joined_to_edge(_alike(picture, np.median(rim, 0)))
    for _ in range(GROUND_LOOKS):
        some = np.flatnonzero(ground)[::GROUND_SOME]
        fitted, *_ = np.linalg.lstsq(bends.reshape(-1, bends.shape[-1])[some], picture.reshape(-1, 3)[some].astype(np.float32), rcond=None)
        ground = _joined_to_edge(_alike(picture, bends @ fitted))
    return ground


def _alike(picture: np.ndarray, colour: np.ndarray) -> np.ndarray:
    return np.abs(picture - colour).max(2) < GROUND_LIKE


def _joined_to_edge(ground: np.ndarray) -> np.ndarray:
    patches, _ = ndimage.label(ground)
    at_edge = np.unique(np.concatenate([patches[0], patches[-1], patches[:, 0], patches[:, -1]]))
    return np.isin(patches, at_edge[at_edge > 0])


def _spread(colours: np.ndarray, known: np.ndarray) -> np.ndarray:
    """A picture that has these colours where they are known, and everywhere else that of the nearest known point."""
    picture = np.zeros((*known.shape, 3), np.uint8)
    picture[known] = colours
    down, across = ndimage.distance_transform_edt(~known, return_distances=False, return_indices=True)
    return picture[down, across]
