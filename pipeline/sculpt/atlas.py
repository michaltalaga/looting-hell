"""The figure's pictures: which spot of the mesh each of their points shows, and what is there."""
import numpy as np

from forms import Clay
from many import shared_out
from paint import Paint, painted, shade

BATCH = 3000
"""Points painted at a time: near one another, so few forms matter to them."""
CUBE = 0.06
"""The size of the cubes that space is divided into to paint neighbours together, in metres."""
MARGIN = 8
"""How far past its edge each patch is spread, in points, so that no gap shows where a picture is drawn small."""
SHADE_TINT = np.array([0.42, 0.33, 0.34], np.float32)
"""What a colour is multiplied by where it is shut in."""


class Atlas:
    def __init__(self, side: int) -> None:
        self.side = side
        self.colour = np.zeros((side, side, 3), np.float32)
        self.surface = np.zeros((side, side, 3), np.float32)
        self.normal = np.zeros((side, side, 3), np.float32)
        self.glow = np.zeros((side, side, 3), np.float32)
        self.filled = np.zeros((side, side), bool)

    def bake(self, clay: Clay, around: list[Clay], corners: "Corners", paints: dict[str, Paint], size: float, plain: bool) -> None:
        """Paints a piece's triangles, whose corners these are. `around` is all the clay that shades it; a `plain` piece takes no shade and no relief."""
        rows, columns, triangle, shares = covered(corners.uv, self.side)
        order = side_by_side((corners.at[triangle] * shares[:, :, None]).sum(1))
        rows, columns, triangle, shares = rows[order], columns[order], triangle[order], shares[order]

        def paint_part(part: slice) -> tuple[np.ndarray, ...]:
            which, share = triangle[part], shares[part][:, :, None]
            up = unit_rows((corners.normal[which] * share).sum(1))
            along = unit_rows((corners.tangent[which] * share).sum(1))
            points = clay.onto((corners.at[which] * share).sum(1))
            found = painted(clay, points, paints)
            openness = np.ones(len(points), np.float32) if plain else shade(around, points, clay.outward(points), size)
            out = up if plain else found.out
            across = np.cross(up, along) * corners.hand[which][:, None]
            colour = found.colour * (SHADE_TINT + (1 - SHADE_TINT) * openness[:, None])
            return colour, np.stack([openness, found.rough, found.metal], -1), np.stack([(out * way).sum(-1) for way in (along, across, up)], -1), found.colour * found.glow[:, None]

        done = shared_out(paint_part, [slice(first, first + BATCH) for first in range(0, len(rows), BATCH)])
        for picture, parts in zip((self.colour, self.surface, self.normal, self.glow), zip(*done)):
            picture[rows, columns] = np.concatenate(parts)
        self.filled[rows, columns] = True

    def pictures(self) -> dict[str, np.ndarray]:
        """The colour, normal and surface (shade, roughness, metal) pictures, and the light given off where anything glows, 0 to 1, their first row the lowest."""
        normal = self.normal.copy()
        normal[..., 2] = np.maximum(normal[..., 2], 0.05)
        normal[~self.filled] = (0, 0, 1)
        normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
        pictures = {"colour": self.colour, "normal": normal * 0.5 + 0.5, "surface": self.surface}
        if self.glow.any():
            pictures["glow"] = self.glow
        return {name: spread(np.clip(picture, 0, 1), self.filled) for name, picture in pictures.items()}


class Corners:
    """A mesh's triangles by their corners (a triangle, a corner, a value)."""

    def __init__(self, at: np.ndarray, normal: np.ndarray, tangent: np.ndarray, hand: np.ndarray, uv: np.ndarray) -> None:
        self.at, self.normal, self.tangent, self.hand, self.uv = at, normal, tangent, hand, uv


def covered(uv: np.ndarray, side: int) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """The picture's points each triangle covers: their row and column, the triangle, and their shares of its corners."""
    found = []
    for index, corners in enumerate(uv * side - 0.5):
        low = np.maximum(np.floor(corners.min(0)).astype(int), 0)
        high = np.minimum(np.ceil(corners.max(0)).astype(int) + 1, side)
        if (high <= low).any():
            continue
        columns, rows = np.meshgrid(np.arange(low[0], high[0]), np.arange(low[1], high[1]))
        one, two = corners[1] - corners[0], corners[2] - corners[0]
        whole = one[0] * two[1] - one[1] * two[0]
        if abs(whole) < 1e-9:
            continue
        x, y = columns - corners[0, 0], rows - corners[0, 1]
        second = (x * two[1] - y * two[0]) / whole
        third = (one[0] * y - one[1] * x) / whole
        # A little past the edges too, so that neighbours leave no gap between them.
        slack = 0.75 / max(np.sqrt(abs(whole)), 1)
        held = (second > -slack) & (third > -slack) & (second + third < 1 + slack)
        shares = np.stack([1 - second - third, second, third], -1)[held].astype(np.float32)
        found.append((rows[held], columns[held], np.full(held.sum(), index), shares))
    rows, columns, triangles, shares = (np.concatenate(values) for values in zip(*found))
    return rows, columns, triangles, shares


def side_by_side(points: np.ndarray) -> np.ndarray:
    """The points' order in which neighbours follow each other, going through space cube by cube: few forms matter to points that lie together."""
    cube = np.floor(points / CUBE).astype(int)
    return np.lexsort((cube[:, 0], cube[:, 1], cube[:, 2]))


def spread(picture: np.ndarray, filled: np.ndarray) -> np.ndarray:
    """The picture with each patch grown past its edges, and what lies far from any in their middling colour."""
    picture, filled = picture.copy(), filled.copy()
    middling = picture[filled].mean(0)
    for _ in range(MARGIN):
        total, count = np.zeros_like(picture), np.zeros(filled.shape, np.float32)
        for step in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            total += np.roll(picture * filled[..., None], step, (0, 1))
            count += np.roll(filled, step, (0, 1))
        grown = ~filled & (count > 0)
        picture[grown] = total[grown] / count[grown][:, None]
        filled |= grown
    picture[~filled] = middling
    return picture


def unit_rows(ways: np.ndarray) -> np.ndarray:
    return ways / np.maximum(np.linalg.norm(ways, axis=-1, keepdims=True), 1e-9)
