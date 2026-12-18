"""Pattern pieces cut into triangles for the cloth simulation: each edge into equal steps, with the same
number of steps on both sides of a seam so its points pair up, and the inside filled with even triangles."""
import math

import numpy as np
from scipy.spatial import Delaunay, cKDTree

import shapes

STEP = 0.03  # the cloth's triangles' side, metres: about 3,500 triangles for a long dress, the game's budget straight away
INSIDE_CLEARANCE = 0.6  # a filling point this many steps from the outline at least, so no sliver triangles
SLIVER = 0.02  # triangles smaller than this share of a step squared are dropped


def segment_counts(pieces: dict, seams: list) -> dict:
    """How many steps each edge is cut into: both edges of a seam get the same number."""
    counts = {}
    for piece_a, edge_a, piece_b, edge_b, _ in seams:
        longest = max(shapes.length(dict(pieces[piece_a])[edge_a]), shapes.length(dict(pieces[piece_b])[edge_b]))
        counts[(piece_a, edge_a)] = counts[(piece_b, edge_b)] = max(2, math.ceil(longest / STEP))
    for piece, edges in pieces.items():
        for edge, line in edges:
            counts.setdefault((piece, edge), max(1, math.ceil(shapes.length(line) / STEP)))
    return counts


def outline(piece: str, edges: list, counts: dict) -> tuple[np.ndarray, dict]:
    """The piece's outline as points in order, and where each edge starts and ends among them."""
    ring, spans = [], {}
    for name, line in edges:
        points = shapes.resample(line, counts[(piece, name)])
        start = len(ring)
        if ring:
            points, start = points[1:], start - 1
        ring.extend(points.tolist())
        spans[name] = (start, len(ring) - 1)
    ring = np.array(ring)
    if np.linalg.norm(ring[0] - ring[-1]) < 1e-6:
        ring = ring[:-1]
        last = edges[-1][0]
        spans[last] = (spans[last][0], 0)
    return ring, spans


def edge_points(span: tuple, ring_size: int) -> list[int]:
    start, end = span
    return list(range(start, end + 1)) if end >= start else list(range(start, ring_size)) + list(range(0, end + 1))


def inside(polygon: np.ndarray, points: np.ndarray) -> np.ndarray:
    x, y = points[:, 0], points[:, 1]
    result = np.zeros(len(points), bool)
    for i in range(len(polygon)):
        (x1, y1), (x2, y2) = polygon[i], polygon[(i + 1) % len(polygon)]
        result ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
    return result


def triangulate(ring: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The outline's points then a triangular grid inside it, and triangles over them, each turning the same way."""
    low, high = ring.min(0), ring.max(0)
    grid = []
    for row, y in enumerate(np.arange(low[1] + STEP / 2, high[1], STEP * math.sqrt(3) / 2)):
        grid.extend((x, y) for x in np.arange(low[0] + (STEP / 2 if row % 2 else 0), high[0], STEP))
    grid = np.array(grid)
    grid = grid[inside(ring, grid)]
    grid = grid[cKDTree(ring).query(grid)[0] > STEP * INSIDE_CLEARANCE]
    points = np.vstack([ring, grid])
    triangles = Delaunay(points).simplices
    triangles = triangles[inside(ring, points[triangles].mean(1))]
    a, b, c = (points[triangles[:, k]] for k in range(3))
    turn = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
    triangles = triangles[np.abs(turn) / 2 > STEP * STEP * SLIVER]
    turn = turn[np.abs(turn) / 2 > STEP * STEP * SLIVER]
    triangles[turn < 0] = triangles[turn < 0][:, [0, 2, 1]]
    return points, triangles
