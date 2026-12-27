"""Where little sky reaches a figure for all that hangs over it: under a chin, a brim, an arm, an apron's hem. The game's
light throws no shadow of a figure on itself, so without this a head runs into its neck in one flat colour."""
from collections.abc import Callable

import numpy as np
from cut_down import Skin
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

WAYS = 48
"""How many ways each spot looks for the sky."""
LOWEST = 0.25
"""How steeply upward the lowest of them goes, as the height it gains for each metre."""
REACH = 0.45
"""How far off, in metres, something still takes light away."""
APART = 0.008
"""How far apart the spots are that look, in metres: a third of an art pixel. What lies between takes the mean of those round it."""
OFF = 0.004
"""How far off the skin a look starts, in metres, so that it doesn't meet the skin it stands on."""
ROUND, WIDE = 12, 0.012
"""How many spots are asked for each point, and how far off, in metres, one counts for about a third."""


def sky(cut: Skin, points: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """How much of the sky above it each of these points of the skin sees, from 0 to 1."""
    tree = BVHTree.FromPolygons(cut.points.tolist(), cut.triangles.tolist())
    ways = [Vector(way) for way in upward()]
    return at_spots(points, normals, lambda spots, facing: np.array([open_to(tree, Vector(spot), Vector(way), ways) for spot, way in zip(spots, facing)]))


def at_spots(points: np.ndarray, normals: np.ndarray, ask: Callable[[np.ndarray, np.ndarray], np.ndarray], apart: float = APART, wide: float = WIDE) -> np.ndarray:
    """What `ask` says of points of the skin that face these ways, asked only at spots this far apart: the rest take the mean of those round them."""
    kept = np.unique(np.floor(points / apart).astype(int), axis=0, return_index=True)[1]
    said = ask(points[kept], normals[kept])
    far, near = cKDTree(points[kept]).query(points, k=ROUND)
    alike = np.maximum(np.einsum("nkx,nx->nk", normals[kept][near], normals), 0.02)
    weights = np.exp(-((far / wide) ** 2)) * alike + 1e-9
    return (weights * said[near]).sum(1) / weights.sum(1)


def open_to(tree: BVHTree, point: Vector, normal: Vector, ways: list[Vector]) -> float:
    start = point + normal * OFF
    return sum(way.dot(normal) > 0 and tree.ray_cast(start, way, REACH)[0] is None for way in ways) / len(ways)


def upward() -> np.ndarray:
    """Ways spread evenly over the sky, as the seeds in a sunflower."""
    index = np.arange(WAYS) + 0.5
    high, turn = LOWEST + (1 - LOWEST) * index / WAYS, np.pi * (1 + 5**0.5) * index
    flat = np.sqrt(1 - high**2)
    return np.stack([flat * np.cos(turn), high, flat * np.sin(turn)], 1)
