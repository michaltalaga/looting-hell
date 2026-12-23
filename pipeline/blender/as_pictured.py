"""Gives a model that AI made from a picture the picture's own colours: TRELLIS.2's come out far darker than what it was
shown, dark ones nearly black. The model is turned until it looks like the picture; what the picture shows takes its
colour from there, and the rest from the part it shows whose colour on the model is most alike and nearest.
"""
import math
import sys
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))

import oklab  # noqa: E402

# The model and the picture are compared at this many cells tall and wide, from this many points of the model.
CELLS = 64
COMPARED = 40_000
# In those cells: how wide a detail of the thing is at most, such as an eye, and how far it may be out of place.
DETAIL = 4
SOFT = 1
# How the picture may see the model: turned aside and from above, in degrees, first roughly, then this near the best.
TURNS = range(0, 360, 10)
HEIGHTS = range(0, 31, 10)
NEARBY = (-7.5, -5, -2.5, 0, 2.5, 5, 7.5)
# How much likelier the picture shows the model square on (it was asked for so), and how much more again its own front,
# where TRELLIS.2 nearly always puts what it was shown: these decide for round things, which look alike all round.
SQUARE_ON = 0.12
OWN_FRONT = 0.33
# The picture is read at this many points tall and wide.
DRAWN = 256
# A place is shown when nothing lies further than this in front of it, as a share of the model's height, and it faces the
# viewer at least this much.
HIDDEN = 0.03
FACES = 0.25
# The picture's edge points, mixed with the ground, that are left out.
EDGE = 2
# In telling which shown part a hidden place is most like, how much a model's height between them counts, and facing
# another way (against a step from black to white, 1): a back is more like the sides next to it than like a mouth in front.
NEARNESS = 0.35
FACING_ALIKE = 0.12
ALIKE = 5
# How far a pixel may be from the plain ground's colour, and from its own surroundings, and still be ground.
GROUND_NEAR = 14
# A colour this near the ground's (0 to 255) may be ground showing through a gap: only a place whose own colour on the model
# is at least this light (Oklab) takes it, as white things do.
GROUND_COLOUR = 22
WHITE = 0.8
# A hidden place whose colour on the model is this far (Oklab) from anything the picture shows keeps its own.
STRANGE = 0.14


class View(NamedTuple):
    """How someone sees the model: their right, their up, the way towards them, and how far they stand round from its front (-Y) and
    above it, in degrees."""

    right: np.ndarray
    above: np.ndarray
    toward: np.ndarray
    turn: float
    height: float


class Drawing(NamedTuple):
    """A picture cut to the thing it shows: its colours in Oklab, where in it the thing is rather than the plain ground,
    where that is not too near the thing's edge, and where a colour could be the ground's."""

    colours: np.ndarray
    thing: np.ndarray
    inside: np.ndarray
    groundlike: np.ndarray


def as_pictured(colours: np.ndarray, where: np.ndarray, facing: np.ndarray, places: np.ndarray, view: View, drawing: Drawing) -> np.ndarray:
    """The colours of these places on the model as the picture shows them; its own colours there (Oklab) tell which are alike."""
    height = np.ptp(places @ view.above)
    front = np.full((DRAWN, DRAWN), -np.inf)
    np.maximum.at(front, tuple(in_drawing(places, places, view).T), places @ view.toward)
    rows, columns = in_drawing(where, places, view).T
    clear = where @ view.toward > ndimage.grey_closing(front, 3)[rows, columns] - HIDDEN * height
    shown = clear & (facing @ view.toward > FACES) & drawing.inside[rows, columns] & (~drawing.groundlike[rows, columns] | (colours[:, 0] > WHITE))
    known = np.concatenate([colours, where * NEARNESS / height, facing * FACING_ALIKE], 1)
    alike = cKDTree(known[shown]).query(known[~shown], k=ALIKE)[1]
    result = np.empty_like(colours)
    result[shown] = drawing.colours[rows[shown], columns[shown]]
    result[~shown] = np.median(result[shown][alike], axis=1)
    strange = np.linalg.norm(colours[shown][alike] - colours[~shown][:, None], axis=2).min(1) > STRANGE
    result[~shown] = np.where(strange[:, None], colours[~shown], result[~shown])
    return result


def view_of(places: np.ndarray, colours: np.ndarray, drawing: Drawing) -> View:
    """The view in which the model looks most like the drawing."""
    some = np.random.default_rng(0).choice(len(places), COMPARED)
    cells = np.linspace(0, DRAWN - 1, CELLS).astype(int)
    wanted = Drawing(*(part[np.ix_(cells, cells)] for part in drawing))

    def like(view: View) -> float:
        square = from_square(view.turn) < 10
        return likeness(places[some], colours[some], view, wanted) + square * (SQUARE_ON + (OWN_FRONT if round(view.turn / 90) % 4 == 0 else 0))

    rough = max((view_from(turn, height) for turn in TURNS for height in HEIGHTS), key=like)
    return max((view_from(rough.turn + aside, rough.height + up) for aside in NEARBY for up in NEARBY), key=like)


def from_square(turn: float) -> float:
    """How far a turn is from the nearest quarter, in degrees."""
    return abs(turn - round(turn / 90) * 90)


def view_from(turn: float, height: float) -> View:
    aside, up = math.radians(turn), math.radians(height)
    toward = np.array([math.sin(aside) * math.cos(up), -math.cos(aside) * math.cos(up), math.sin(up)])
    right = np.array([math.cos(aside), math.sin(aside), 0])
    return View(right, np.cross(toward, right), toward, turn, height)


def likeness(places: np.ndarray, colours: np.ndarray, view: View, wanted: Drawing) -> float:
    """The share of the two outlines common to both, and how their colours and their details rise and fall together within it."""
    cells = in_drawing(places, places, view) * CELLS // DRAWN
    nearest_last = np.argsort(places @ view.toward)
    drawn = np.full((CELLS, CELLS, 3), np.nan)
    drawn[tuple(cells[nearest_last].T)] = colours[nearest_last]
    covered = ~np.isnan(drawn[..., 0])
    outline = ndimage.binary_closing(np.pad(covered, 2))[2:-2, 2:-2]
    both = covered & wanted.thing
    common = (outline & wanted.thing).sum() / (outline | wanted.thing).sum()
    model, picture = (blurred(seen, both, SOFT) for seen in (drawn, wanted.colours))
    details = (seen - blurred(seen, both, DETAIL) for seen in (model, picture))
    return float(common + together(model[both], picture[both]) + together(*(detail[both] for detail in details)))


def together(some: np.ndarray, others: np.ndarray) -> float:
    """How two pictures' channels rise and fall together (1 as one, 0 not at all), those that vary more counting more."""
    a, b = some - some.mean(0), others - others.mean(0)
    alike = (a * b).sum(0) / np.sqrt((a**2).sum(0) * (b**2).sum(0) + 1e-9)
    return float(np.average(alike, weights=b.std(0) + 1e-9))


def blurred(seen: np.ndarray, where: np.ndarray, wide: float) -> np.ndarray:
    """A picture blurred over the cells where it shows the thing alone."""
    share = ndimage.gaussian_filter(where.astype(float), wide) + 1e-9
    return ndimage.gaussian_filter(np.where(where[..., None], seen, 0), (wide, wide, 0)) / share[..., None]


def in_drawing(where: np.ndarray, places: np.ndarray, view: View) -> np.ndarray:
    """The row and column at which each place is drawn when the whole model fills the drawing."""
    across, up = places @ view.right, places @ view.above
    rows = (up.max() - where @ view.above) / np.ptp(up)
    columns = (where @ view.right - across.min()) / np.ptp(across)
    return np.clip((np.stack([rows, columns], 1) * DRAWN).astype(int), 0, DRAWN - 1)


def drawing_in(picture: str) -> Drawing:
    whole = Image.open(picture).convert("RGB").resize((512, 512), Image.Resampling.BOX)
    pixels = np.array(whole).astype(float)
    ground = np.median(np.concatenate([pixels[0], pixels[-1], pixels[:, 0], pixels[:, -1]]), axis=0)
    thing = thing_in(pixels, ground)
    rows, columns = np.flatnonzero(thing.any(1)), np.flatnonzero(thing.any(0))
    box = (int(columns[0]), int(rows[0]), int(columns[-1]) + 1, int(rows[-1]) + 1)
    masks = thing, ndimage.binary_erosion(thing, iterations=EDGE), ndimage.binary_dilation(np.abs(pixels - ground).max(2) < GROUND_COLOUR, iterations=EDGE)
    drawn = np.array(whole.crop(box).resize((DRAWN, DRAWN), Image.Resampling.BOX)).astype(float)
    return Drawing(oklab.from_rgb(drawn), *(np.array(Image.fromarray(where).crop(box).resize((DRAWN, DRAWN), Image.Resampling.NEAREST)) for where in masks))


def thing_in(pixels: np.ndarray, ground: np.ndarray) -> np.ndarray:
    """Which pixels are the thing: all but the plain, pale ground that reaches the picture's border."""
    calm = np.abs(pixels - ndimage.gaussian_filter(pixels, (6, 6, 0))).max(2) < GROUND_NEAR
    plain = calm & (np.ptp(pixels, axis=2) < np.ptp(ground) + GROUND_NEAR) & (pixels.mean(2) > ground.mean() - 3 * GROUND_NEAR)
    piece, _ = ndimage.label(plain)
    outer = np.unique(np.concatenate([piece[0], piece[-1], piece[:, 0], piece[:, -1]]))
    # The ground stops a blurred edge short of the thing, and that much again is taken off the thing's side of it.
    thing = ndimage.binary_opening(ndimage.binary_erosion(~np.isin(piece, outer[outer > 0]), iterations=3 * EDGE), iterations=EDGE)
    named, count = ndimage.label(thing)
    return named == 1 + np.argmax(ndimage.sum_labels(thing, named, range(1, count + 1)))
