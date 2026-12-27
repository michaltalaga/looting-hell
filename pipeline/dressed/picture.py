"""The cut skin's picture: which spot of the skin each point of it shows, and which way it faces there."""
import numpy as np
from scipy import ndimage

from cut_down import Skin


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

    def painted(self, colours: np.ndarray) -> np.ndarray:
        """The picture with these colours at its points, each patch run on past its edge."""
        whole = np.zeros((self.side, self.side, colours.shape[1]), colours.dtype)
        whole[self.on] = colours
        nearest = ndimage.distance_transform_edt(~self.on, return_distances=False, return_indices=True)
        return whole[tuple(nearest)]
