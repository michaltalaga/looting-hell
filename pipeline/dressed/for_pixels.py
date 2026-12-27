"""What models made for pixel art have in common: one skin of few triangles, its head kept finer, and a small picture."""
import numpy as np

from cut_down import Skin

KEYS_A_SECOND = 12
HEAD_CUT, HEAD_SIZE = 0.35, 2.0
"""How readily the head is cut, beside 1 for the rest, and how much larger it is drawn in the picture."""
MOST_BONES = 4
SHINES = 128
"""The opacity that says a point shines by itself."""


def unwelded(skin: Skin, joints: np.ndarray, weights: np.ndarray, normals: np.ndarray) -> tuple[np.ndarray, ...]:
    """The skin's points, one for each place in the picture that shows it."""
    flat = np.c_[skin.triangles.reshape(-1), skin.uvs.reshape(-1, 2).round(5)]
    kept, numbers = np.unique(flat, axis=0, return_inverse=True)
    owner = kept[:, 0].astype(int)
    return skin.points[owner], normals[owner], kept[:, 1:], joints[owner], weights[owner], numbers.reshape(-1, 3)
