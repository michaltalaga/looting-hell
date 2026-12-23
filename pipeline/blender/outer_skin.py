"""A detailed model's outside as one closed surface: hollow shells filled, layers inside dropped. Points of the model are
gathered into blocks; every empty block that can be seen from round about is outside, and the rest is solid.
"""
import math

import numpy as np
from scipy import ndimage

# Directions the model is looked at from: rings at these heights in degrees, so many round each. None from below, so a
# shell open at the bottom is filled too.
VIEWS = {0: 24, 25: 20, 50: 12, 75: 6}
# Empty blocks kept round the model.
ROOM = 4
# How far the blocks' steps are smoothed, in blocks.
SMOOTHED = 0.8
# Loose pieces with less than this share of the whole's blocks are crumbs.
LEAST_PIECE = 0.004
SOLID_FROM = 0.5
CROSS = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)


def outer_skin(places: np.ndarray, block: float, least_views: int = 1, narrowest: float = 0) -> tuple[np.ndarray, np.ndarray]:
    """The surface's corners and its four-sided faces, from points on the model that lie closer together than a block.

    What fewer than `least_views` viewers see into and gaps narrower than `narrowest` blocks are filled: a tunnel between
    a cloak and a back shows to hardly anyone, and a few dozen of them take all the triangles of a small budget.
    """
    corner = places.min(0) - ROOM * block
    grid = np.zeros(np.ceil((places.max(0) - corner) / block).astype(int) + ROOM, bool)
    grid[tuple(((places - corner) / block).astype(int).T)] = True
    shell = ndimage.binary_dilation(grid)
    solid = ndimage.binary_erosion(~seen_from_outside(shell, least_views), border_value=0)
    if narrowest:
        solid = ndimage.binary_fill_holes(without_gaps(solid, narrowest))
    corners, faces = surface_of(ndimage.gaussian_filter(whole_pieces(solid).astype(np.float32), SMOOTHED), SOLID_FROM)
    return (corners + 0.5) * block + corner, faces


def without_gaps(solid: np.ndarray, narrowest: float) -> np.ndarray:
    grown = ndimage.distance_transform_edt(~solid) <= narrowest / 2
    return ndimage.distance_transform_edt(grown) > narrowest / 2


def seen_from_outside(shell: np.ndarray, least_views: int = 1) -> np.ndarray:
    """The empty blocks with nothing of the shell between them and so many viewers."""
    full = np.argwhere(shell).astype(np.float32)
    empty = np.argwhere(~shell).astype(np.float32)
    views = np.zeros(len(empty), np.int32)
    for height, around in VIEWS.items():
        for step in range(around):
            turn, up = math.tau * (step + 0.5 * (height % 2)) / around, math.radians(height)
            toward = np.array([math.cos(turn) * math.cos(up), math.sin(turn) * math.cos(up), math.sin(up)], np.float32)
            right = np.array([-math.sin(turn), math.cos(turn), 0], np.float32)
            above = np.cross(toward, right).astype(np.float32)
            hidden = np.flatnonzero(views < least_views)
            columns, rows = full @ right, full @ above
            low = np.array([columns.min(), rows.min()]) - 2
            front = np.full((int(columns.max() - low[0]) + 4, int(rows.max() - low[1]) + 4), -np.inf, np.float32)
            np.maximum.at(front, (np.rint(columns - low[0]).astype(int), np.rint(rows - low[1]).astype(int)), full @ toward)
            front = ndimage.maximum_filter(front, footprint=CROSS)
            asked = empty[hidden]
            across, along = np.rint(asked @ right - low[0]).astype(int), np.rint(asked @ above - low[1]).astype(int)
            over = (across >= 0) & (along >= 0) & (across < front.shape[0]) & (along < front.shape[1])
            clear = np.ones(len(asked), bool)
            clear[over] = (asked[over] @ toward) > front[across[over], along[over]]
            views[hidden[clear]] += 1
    outside = np.zeros(shell.shape, bool)
    outside[tuple(empty[views >= least_views].astype(int).T)] = True
    return outside


def whole_pieces(solid: np.ndarray) -> np.ndarray:
    piece, count = ndimage.label(solid)
    sizes = np.bincount(piece.ravel(), minlength=count + 1)
    kept = sizes > LEAST_PIECE * solid.sum()
    kept[0] = False
    return kept[piece]


def surface_of(field: np.ndarray, level: float) -> tuple[np.ndarray, np.ndarray]:
    """Where the field crosses the level (surface nets): a corner in each cell it passes through, a face over each edge."""
    inside = field > level
    total = np.zeros((*(size - 1 for size in field.shape), 3), np.float32)
    count = np.zeros(total.shape[:3], np.int32)
    for axis in range(3):
        others = [other for other in range(3) if other != axis]
        for near in ((0, 0), (0, 1), (1, 0), (1, 1)):
            first = [slice(None)] * 3
            first[axis] = slice(0, -1)
            for other, step in zip(others, near):
                first[other] = slice(step, field.shape[other] - 1 + step)
            second = list(first)
            second[axis] = slice(1, None)
            a, b = field[tuple(first)], field[tuple(second)]
            crosses = inside[tuple(first)] != inside[tuple(second)]
            share = np.where(crosses, (level - a) / np.where(crosses, b - a, 1), 0)
            total[..., axis] += share
            for other, step in zip(others, near):
                total[..., other] += crosses * step
            count += crosses
    active = count > 0
    number = np.full(count.shape, -1, np.int64)
    number[active] = np.arange(active.sum())
    corners = np.argwhere(active) + total[active] / count[active][:, None]
    faces = []
    for axis in range(3):
        first = [slice(1, -1)] * 3
        first[axis] = slice(0, -1)
        second = list(first)
        second[axis] = slice(1, None)
        crosses = np.argwhere(inside[tuple(first)] != inside[tuple(second)])
        at = crosses + [0 if side == axis else 1 for side in range(3)]
        one, two = (axis + 1) % 3, (axis + 2) % 3
        ring = []
        for back_one, back_two in ((1, 1), (0, 1), (0, 0), (1, 0)):
            cell = at.copy()
            cell[:, one] -= back_one
            cell[:, two] -= back_two
            ring.append(number[tuple(cell.T)])
        quads = np.stack(ring, 1)
        outward = inside[tuple(at.T)]
        faces.append(np.where(outward[:, None], quads, quads[:, ::-1]))
    return corners, np.concatenate(faces)
