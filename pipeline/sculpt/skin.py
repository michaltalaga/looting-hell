"""The mesh of a clay's surface, drawn through a grid (surface nets): one point in each cell the surface crosses."""
import numpy as np

from forms import Clay


def skin(clay: Clay, step: float) -> tuple[np.ndarray, np.ndarray]:
    """The surface's points and its quads, in cells of this size."""
    low = clay.low - 3 * step
    shape = tuple(np.ceil((clay.high + 3 * step - low) / step).astype(int) + 1)
    field = clay.on_grid(low, step, shape)
    inside = field < 0
    cells = tuple(size - 1 for size in shape)
    total = np.zeros((*cells, 3), np.float32)
    count = np.zeros(cells, np.float32)
    for axis in range(3):
        crossed, at = crossings(field, inside, axis)
        for shift in np.ndindex(2, 2):
            add_crossings(total, count, crossed, at, axis, shift)
    held = count > 0
    number = np.full(cells, -1, np.int64)
    number[held] = np.arange(held.sum())
    corners = np.argwhere(held)
    points = low + step * (corners + total[held] / count[held][:, None])
    return points.astype(np.float32), np.concatenate([quads(inside, number, axis) for axis in range(3)])


def crossings(field: np.ndarray, inside: np.ndarray, axis: int) -> tuple[np.ndarray, np.ndarray]:
    """Where the grid's edges along an axis cross the surface: the edges' own places, and how far along each."""
    first, last = cut(field, axis, 0, -1), cut(field, axis, 1, None)
    crossed = np.argwhere(cut(inside, axis, 0, -1) != cut(inside, axis, 1, None))
    one, other = first[tuple(crossed.T)], last[tuple(crossed.T)]
    return crossed, one / (one - other)


def add_crossings(total: np.ndarray, count: np.ndarray, crossed: np.ndarray, at: np.ndarray, axis: int, shift: tuple[int, int]) -> None:
    """Adds each crossing to one of the four cells round its edge, `shift` cells before it across the edge."""
    across = [other for other in range(3) if other != axis]
    cell = crossed.copy()
    cell[:, across] -= shift
    kept = (cell >= 0).all(-1) & (cell < total.shape[:3]).all(-1)
    offset = np.zeros((len(cell), 3), np.float32)
    offset[:, across] = shift
    offset[:, axis] = at
    where = tuple(cell[kept].T)
    np.add.at(total, where, offset[kept])
    np.add.at(count, where, 1)


def quads(inside: np.ndarray, number: np.ndarray, axis: int) -> np.ndarray:
    """A quad through the four cells round each crossed edge along an axis, facing outward."""
    crossed = np.argwhere(cut(inside, axis, 0, -1) != cut(inside, axis, 1, None))
    one, other = [(axis + turn) % 3 for turn in (1, 2)]
    crossed = crossed[((crossed[:, [one, other]] > 0) & (crossed[:, [one, other]] < np.array(number.shape)[[one, other]])).all(-1)]
    ring = []
    for back in ((0, 0), (1, 0), (1, 1), (0, 1)):
        cell = crossed.copy()
        cell[:, one] -= back[0]
        cell[:, other] -= back[1]
        ring.append(number[tuple(cell.T)])
    found = np.stack(ring, -1)
    outward = inside[tuple(crossed.T)]
    return np.where(outward[:, None], found, found[:, ::-1])


def cut(values: np.ndarray, axis: int, first: int, last: int | None) -> np.ndarray:
    part = [slice(None)] * 3
    part[axis] = slice(first, last)
    return values[tuple(part)]
