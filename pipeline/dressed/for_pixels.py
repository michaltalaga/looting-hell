"""What models made for pixel art have in common: one skin of few triangles, its head kept finer, and a small picture."""
import numpy as np

from cut_down import Skin

TRIANGLES = 1200
PICTURE = 256
"""The picture's side, in points: a point is about a third of an art pixel."""
KEYS_A_SECOND = 12
HEAD_CUT, HEAD_SIZE = 0.35, 2.0
"""How readily the head is cut, beside 1 for the rest, and how much larger it is drawn in the picture."""
MOST_BONES = 4
SHINES = 128
"""The opacity that says a point shines by itself."""


def unwelded(skin: Skin, joints: np.ndarray, weights: np.ndarray, normals: np.ndarray | None = None) -> tuple[np.ndarray, ...]:
    """The skin's points, one for each place in the picture that shows it, with these normals, or smooth ones by the triangles round each."""
    normals = smooth_normals(skin) if normals is None else normals
    flat = np.c_[skin.triangles.reshape(-1), skin.uvs.reshape(-1, 2).round(5)]
    kept, numbers = np.unique(flat, axis=0, return_inverse=True)
    owner = kept[:, 0].astype(int)
    return skin.points[owner], normals[owner], kept[:, 1:], joints[owner], weights[owner], numbers.reshape(-1, 3)


def smooth_normals(skin: Skin) -> np.ndarray:
    normals = np.zeros_like(skin.points)
    corners = skin.points[skin.triangles]
    facing = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    for corner in range(3):
        np.add.at(normals, skin.triangles[:, corner], facing)
    return normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
