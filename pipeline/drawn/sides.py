"""A figure's model as it is drawn over: its triangles, and the four sides it is seen from, in one picture. A view is flat (no
perspective), in glTF's axes: up is +Y and the figure faces +Z."""
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from glb import Glb

BODY = "fighter"
"""The mesh of the whole figure; the others show its lasting injuries."""
VIEW = (700, 864)
"""A view's size in points."""
ROOM = 1.06
"""A view is this many times as high as the figure."""
SHEET = (1792, 896)
"""The size of the picture that all four sides stand in, one that FLUX draws at."""


@dataclass(frozen=True)
class Side:
    """Where it is seen from (`toward`, the way to the viewer), and which way of the figure is to the right in the picture."""

    name: str
    toward: np.ndarray
    right: np.ndarray


SIDES = tuple(
    Side(name, np.array(toward, float), np.array(right, float))
    for name, toward, right in (("front", (0, 0, 1), (1, 0, 0)), ("left", (1, 0, 0), (0, 0, -1)), ("back", (0, 0, -1), (-1, 0, 0)), ("right", (-1, 0, 0), (0, 0, 1)))
)


@dataclass(frozen=True)
class Mesh:
    points: np.ndarray
    normals: np.ndarray
    uvs: np.ndarray
    triangles: np.ndarray


class Figure:
    """A dressed figure's model for ordinary 3D (`pipeline/dressed/`), held as it was made, its arms away from its body."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.model = Glb(path)
        self.meshes = {mesh["name"]: self._read(mesh) for mesh in self.model.json["meshes"]}
        self.body = self.meshes[BODY]
        least, most = self.body.points.min(0), self.body.points.max(0)
        self.tall = most[1] - least[1]
        self.middle = np.array([0, (least[1] + most[1]) / 2, (least[2] + most[2]) / 2])

    def _read(self, mesh: dict) -> Mesh:
        part = mesh["primitives"][0]
        fields = {name: self.model.array(index) for name, index in part["attributes"].items()}
        return Mesh(fields["POSITION"], fields["NORMAL"], fields["TEXCOORD_0"], self.model.array(part["indices"]).reshape(-1, 3))

    def seen(self, points: np.ndarray, side: Side) -> tuple[np.ndarray, np.ndarray]:
        """Where these points are in a side's view, across and down, and how near the viewer they are, in metres."""
        wide, high = VIEW
        away = points - self.middle
        per_metre = high / (self.tall * ROOM)
        return np.stack([away @ side.right * per_metre + wide / 2, high / 2 - away[:, 1] * per_metre], 1), away @ side.toward


def drawn_flat(places: np.ndarray, triangles: np.ndarray, values: np.ndarray, size: tuple[int, int], near: np.ndarray | None = None) -> tuple[np.ndarray, np.ndarray]:
    """Fills triangles with the values at their corners in a picture this wide and high, and says where any lies. The
    nearest wins where `near` says how near each corner is, else the last."""
    wide, high = size
    filled = np.zeros((high, wide, values.shape[1]), np.float32)
    nearest = np.full((high, wide), -np.inf, np.float32)
    is_filled = np.zeros((high, wide), bool)
    for triangle in triangles:
        a, b, c = places[triangle]
        left, top = np.maximum(np.floor(np.min((a, b, c), 0)).astype(int), 0)
        right, bottom = np.minimum(np.ceil(np.max((a, b, c), 0)).astype(int) + 1, size)
        (abx, aby), (acx, acy) = b - a, c - a
        area = abx * acy - acx * aby
        if right <= left or bottom <= top or abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(left, right) + 0.5 - a[0], np.arange(top, bottom) + 0.5 - a[1])
        of_b, of_c = (x * acy - acx * y) / area, (abx * y - x * aby) / area
        inside = (of_b >= -1e-3) & (of_c >= -1e-3) & (of_b + of_c <= 1.001)
        down, across = np.nonzero(inside)
        down, across = down + top, across + left
        shares = np.stack([1 - of_b - of_c, of_b, of_c], -1)[inside]
        if near is not None:
            nearness = shares @ near[triangle]
            wins = nearness > nearest[down, across]
            down, across, shares = down[wins], across[wins], shares[wins]
            nearest[down, across] = nearness[wins]
        filled[down, across] = shares @ values[triangle]
        is_filled[down, across] = True
    return filled, is_filled
