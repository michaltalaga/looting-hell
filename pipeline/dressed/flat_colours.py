"""A figure's paint as a few flat colours, each patch at least about an art pixel wide: what each piece is made of, its
commonest colours, pushed apart so that neighbours differ at a glance."""
from dataclasses import dataclass

import numpy as np
from scipy.spatial import cKDTree

import oklab
from cut_down import Spots, spots_on
from outfit import COLOUR, GLOW, SURFACE, Layer
from sheet import dyed

APART = 0.006
"""How far apart the spots lie at which the layers' paint is read, in metres."""
HUE_COUNTS = 4
"""How much more a difference in hue counts than one in lightness: blood on leather is another colour, a fold is not."""
FIRST_KINDS, KINDS = 8, 3
"""How many colours one mesh of a piece is first sorted into, so that a small stain is found, and the most it ends up with."""
ALIKE = 0.1
"""Colours of one mesh nearer than this, in Oklab, are one: wear and weave only make spots at this size."""
LEAST = 0.025
"""A colour on less of its mesh than this joins the nearest."""
ENOUGH = 4000
"""How many spots of a mesh its colours are found from."""
METALNESS = 2
"""The channel of a surface's picture that says how much it is metal."""
METAL_DARKER = 0.3
"""How much darker and greyer than its paint metal is shown: in ordinary 3D it mirrors the dark around it, which pixel art doesn't draw."""
SHINING = 60
"""A glow brighter than this, of 255, is a flame."""


@dataclass
class Paint:
    """What the layers show at many spots: where, which way it faces, its kind of colour, and the kinds' colours."""

    points: np.ndarray
    normals: np.ndarray
    kinds: np.ndarray
    colours: np.ndarray
    """Each kind's colour, in Oklab."""
    meshes: list[tuple[str, str]]
    """The piece and mesh each kind belongs to."""
    flames: np.ndarray
    """Whether each kind shines by itself."""
    layers: list[Layer]
    owners: np.ndarray
    """The layer each spot is on."""
    spots: list[Spots]


def paint_of(layers: list[Layer], seed: int = 0) -> Paint:
    paint = Paint(np.empty((0, 3)), np.empty((0, 3)), np.empty(0, int), np.empty((0, 3)), [], np.empty(0, bool), layers, np.empty(0, int), [])
    points, normals, kinds, colours, flames, owners = [], [], [], [], [], []
    for place, layer in enumerate(layers):
        spots = spots_on(layer.points, layer.triangles, APART)
        uvs = spots.of(layer.uvs, layer.triangles)
        seen = oklab.from_rgb(read(dyed(layer.pictures[COLOUR], layer.dye), uvs).astype(float))
        if SURFACE in layer.pictures:
            seen *= 1 - METAL_DARKER * read(layer.pictures[SURFACE], uvs)[:, METALNESS, None] / 255
        burning = read(layer.pictures[GLOW], uvs).max(1) > SHINING if GLOW in layer.pictures else np.zeros(len(uvs), bool)
        for shines in (False, True):
            of_these = np.flatnonzero(burning == shines)
            if not len(of_these):
                continue
            sorted_as, found = main_colours(seen[of_these], np.random.default_rng(seed))
            kinds.append((of_these, sorted_as + len(paint.meshes), place))
            colours.append(found)
            flames += [shines] * len(found)
            paint.meshes += [(layer.piece, layer.mesh)] * len(found)
        points.append(spots.of(layer.points, layer.triangles))
        normals.append(spots.of(layer.normals, layer.triangles))
        owners.append(np.full(len(uvs), place))
        paint.spots.append(spots)
    starts = np.cumsum([0, *(len(each) for each in points)])
    paint.points, paint.normals, paint.owners = np.concatenate(points), np.concatenate(normals), np.concatenate(owners)
    paint.kinds = np.empty(len(paint.points), int)
    for of_these, numbers, place in kinds:
        paint.kinds[starts[place] + of_these] = numbers
    paint.colours, paint.flames = np.concatenate(colours), np.array(flames)
    return paint


def read(picture: np.ndarray, uvs: np.ndarray) -> np.ndarray:
    high, wide = picture.shape[:2]
    return picture[np.clip((uvs[:, 1] * high).astype(int), 0, high - 1), np.clip((uvs[:, 0] * wide).astype(int), 0, wide - 1)]


def main_colours(seen: np.ndarray, random: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """The few colours that a mesh's paint comes to, and which one each spot is nearest to."""
    weighed = seen * [1, HUE_COUNTS, HUE_COUNTS]
    centres = few_colours(weighed if len(seen) <= ENOUGH else weighed[random.choice(len(seen), ENOUGH, replace=False)], random)
    return distances(weighed, centres).argmin(1), centres / [1, HUE_COUNTS, HUE_COUNTS]


def few_colours(seen: np.ndarray, random: np.random.Generator) -> np.ndarray:
    """Sorts the colours into many kinds, then joins those that are alike, the nearest first, until few are left."""
    centres = seen[random.choice(len(seen), 1)]
    while len(centres) < min(FIRST_KINDS, len(seen)):
        far = distances(seen, centres).min(1) ** 2
        if far.sum() == 0:
            break
        centres = np.vstack([centres, seen[random.choice(len(seen), p=far / far.sum())]])
    for _ in range(20):
        nearest = distances(seen, centres).argmin(1)
        centres = np.array([seen[nearest == kind].mean(0) if (nearest == kind).any() else centres[kind] for kind in range(len(centres))])
    share = np.bincount(nearest, minlength=len(centres)) / len(seen)
    while len(centres) > 1:
        gaps = distances(centres, centres) + np.eye(len(centres)) * 9
        one, other = np.unravel_index(gaps.argmin(), gaps.shape)
        if gaps[one, other] > ALIKE and len(centres) <= KINDS:
            if share.min() >= LEAST:
                break
            one = share.argmin()
            other = gaps[one].argmin()
        centres[other] = (centres[one] * share[one] + centres[other] * share[other]) / (share[one] + share[other])
        share[other] += share[one]
        centres, share = np.delete(centres, one, 0), np.delete(share, one)
    return centres


def distances(some: np.ndarray, others: np.ndarray) -> np.ndarray:
    return np.linalg.norm(some[:, None] - others, axis=2)


BRIGHTER = 0.4
"""How far the figure's middle lightness moves to that of the middle grey."""
MIDDLE = 0.52
SPREAD = 1.25
"""How much farther from its middle each lightness is moved: at this size only differences show."""
LIGHTNESS = (0.24, 0.93)
RICHER, RICHEST = 1.25, 0.16
"""How much stronger colours are made than more light would make them, and the strongest any may be."""
GREY = 0.04
"""A colour weaker than this is as good as grey, and made stronger only by its share of this: rich steel is pink."""
BLACK = 0.01
"""A colour darker than this is black: how many times lighter it gets says nothing."""
NEIGHBOURS = 0.11
"""How far apart in Oklab the colours of pieces that touch end up, where that takes a push of no more than `PUSHED`."""
PUSHED = 0.06
"""The most a colour gets lighter or darker for its neighbours' sake: more would make it another stuff."""
TOUCHING = 0.015
"""Kinds this near, in metres, touch."""


def strengthened(colours: np.ndarray, shares: np.ndarray, touching: np.ndarray, fixed: np.ndarray, brighter: float = BRIGHTER) -> np.ndarray:
    """The kinds' colours for a few pixels: lighter as a whole, spread about their own middle, richer, and neighbours apart. The `fixed` ones stay."""
    result = colours.copy()
    middle = np.average(colours[:, 0], weights=shares)
    result[:, 0] = np.clip(middle + (MIDDLE - middle) * brighter + (colours[:, 0] - middle) * SPREAD, *LIGHTNESS)
    strength = np.linalg.norm(colours[:, 1:], axis=1)
    richer = strength * np.maximum(result[:, 0] / np.maximum(colours[:, 0], BLACK), 1) * (1 + (RICHER - 1) * np.minimum(strength / GREY, 1))
    result[:, 1:] *= (np.minimum(richer, np.maximum(RICHEST, strength)) / np.maximum(strength, 1e-6))[:, None]
    result[fixed] = colours[fixed]
    before = result[:, 0].copy()
    for _ in range(60):
        gaps = result[:, None] - result
        short = np.where(touching, np.clip(NEIGHBOURS - np.linalg.norm(gaps, axis=2), 0, None), 0)
        if short.max() < 1e-3:
            break
        way = np.where(gaps[..., 0] == 0, np.sign(np.arange(len(result))[:, None] - np.arange(len(result))), np.sign(gaps[..., 0]))
        # The smaller of two moves more.
        lighter = shares[None] / (shares[:, None] + shares[None])
        push = (short * way * lighter * 0.5).sum(1)
        push[fixed] = 0
        result[:, 0] = np.clip(np.clip(result[:, 0] + push, before - PUSHED, before + PUSHED), *LIGHTNESS)
    return result


def touching_kinds(points: np.ndarray, kinds: np.ndarray, paint: Paint) -> np.ndarray:
    """Which kinds lie beside one another on the figure, but for those of one mesh, whose shades belong together."""
    count = len(paint.colours)
    touching = np.zeros((count, count), bool)
    far, near = cKDTree(points).query(points, k=12, distance_upper_bound=TOUCHING, workers=-1)
    there = np.isfinite(far)
    touching[np.repeat(kinds, near.shape[1])[there.reshape(-1)], kinds[near[there]]] = True
    of_one = np.array([[one == other for other in paint.meshes] for one in paint.meshes])
    return (touching | touching.T) & ~of_one
