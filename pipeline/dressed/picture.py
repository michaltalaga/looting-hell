"""The cut skin's picture: which spot of the skin each point of it shows, and the kind of paint there."""
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree

from cut_down import Skin
from flat_colours import Paint

NEAR = 24
"""How many spots of the paint each point is judged by."""
FACING = 0.25
"""How squarely a spot must face the way the skin does to count."""
OUTER = 1.2
"""How much a spot farther out counts as nearer: skin is painted by the cloth over it, not by what lies under."""
PATCH = 0.025
"""How far round a point others have a say in its kind, in metres: a patch smaller than this only flickers."""
ROUNDS = 3
HOLLOW = 0.02
"""How far from any paint, in metres, a point that faces down lies in the hollow under a garment, which the one skin closes."""
DOWN = 0.3


class Picture:
    def __init__(self, skin: Skin, side: int) -> None:
        self.side = side
        self.shown = np.full((side, side), -1)
        """The triangle each point lies on; -1 beside them."""
        shares = np.zeros((side, side, 3))
        for number, corners in enumerate(skin.uvs * side):
            low, high = np.clip(np.floor(corners.min(0)).astype(int), 0, side - 1), np.clip(np.ceil(corners.max(0)).astype(int), 0, side - 1)
            across, down = np.meshgrid(np.arange(low[0], high[0] + 1) + 0.5, np.arange(low[1], high[1] + 1) + 0.5)
            (ax, ay), (bx, by), (cx, cy) = corners
            whole = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(whole) < 1e-9:
                continue
            second = ((across - ax) * (cy - ay) - (cx - ax) * (down - ay)) / whole
            third = ((bx - ax) * (down - ay) - (across - ax) * (by - ay)) / whole
            own = np.stack([1 - second - third, second, third], -1)
            inside = (own >= -0.02).all(-1)
            here = (slice(low[1], high[1] + 1), slice(low[0], high[0] + 1))
            self.shown[here][inside] = number
            shares[here][inside] = own[inside]
        self.on = self.shown >= 0
        triangles = skin.points[skin.triangles]
        normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
        self.points = np.einsum("nc,ncx->nx", shares[self.on], triangles[self.shown[self.on]])
        self.normals = (normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12))[self.shown[self.on]]

    def kinds(self, paint: Paint) -> np.ndarray:
        """The kind of paint at each point, in patches no smaller than shows."""
        far, near = cKDTree(paint.points).query(self.points, k=NEAR, workers=-1)
        outward = np.einsum("nkx,nx->nk", paint.points[near] - self.points[:, None], self.normals)
        facing = np.einsum("nkx,nx->nk", paint.normals[near], self.normals) > FACING
        cost = far - OUTER * outward + np.where(facing, 0, 1)
        kinds = paint.kinds[near[np.arange(len(near)), cost.argmin(1)]]
        count = len(paint.colours)
        reach, around = cKDTree(self.points).query(self.points, k=64, distance_upper_bound=PATCH, workers=-1)
        there = np.isfinite(reach)
        alike = np.where(there, np.einsum("nkx,nx->nk", self.normals[np.where(there, around, 0)], self.normals) > 0.3, False)
        for _ in range(ROUNDS):
            votes = np.zeros((len(kinds), count))
            for column in range(around.shape[1]):
                say = alike[:, column]
                votes[np.flatnonzero(say), kinds[around[say, column]]] += 1
            votes[np.arange(len(kinds)), kinds] += 0.5
            kinds = votes.argmax(1)
        return kinds

    def hollow(self, paint: Paint) -> np.ndarray:
        """Which points close a garment from below, where only the dark inside it would show."""
        return (cKDTree(paint.points).query(self.points, workers=-1)[0] > HOLLOW) & (self.normals[:, 1] < -DOWN)

    def painted(self, colours: np.ndarray) -> np.ndarray:
        """The picture with these colours at its points, each patch run on past its edge."""
        whole = np.zeros((self.side, self.side, colours.shape[1]), colours.dtype)
        whole[self.on] = colours
        nearest = ndimage.distance_transform_edt(~self.on, return_distances=False, return_indices=True)
        return whole[tuple(nearest)]
