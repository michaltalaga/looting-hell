"""Turns, worked out for all frames of a move at once: arrays whose last axes are a 3 by 3 matrix, a direction or a quaternion."""
import numpy as np

UP, AHEAD = np.array([0.0, 1.0, 0.0]), np.array([0.0, 0.0, 1.0])
"""The game's axes: a figure faces the third, and the first is on its left."""


def unit(ways: np.ndarray) -> np.ndarray:
    return ways / np.maximum(np.linalg.norm(ways, axis=-1, keepdims=True), 1e-9)


def across(ways: np.ndarray, axes: np.ndarray) -> np.ndarray:
    """What is left of these directions square to these axes, as directions."""
    return unit(ways - (ways * axes).sum(-1, keepdims=True) * axes)


def frame(along: np.ndarray, side: np.ndarray) -> np.ndarray:
    """The turn that takes the first axis to `along` and the second as near to `side` as that lets it."""
    first = unit(along)
    second = across(side, first)
    return np.stack([first, second, np.cross(first, second)], -1)


def about(axes: np.ndarray, angles: np.ndarray) -> np.ndarray:
    """The turn by an angle in radians about an axis."""
    axes, angles = np.broadcast_arrays(axes, np.asarray(angles)[..., None])
    x, y, z = np.moveaxis(axes, -1, 0)
    angle, none = angles[..., 0], np.zeros_like(x)
    cross = np.stack([np.stack([none, -z, y], -1), np.stack([z, none, -x], -1), np.stack([-y, x, none], -1)], -2)
    return np.eye(3) + np.sin(angle)[..., None, None] * cross + (1 - np.cos(angle))[..., None, None] * (cross @ cross)


def leaned(degrees: np.ndarray) -> np.ndarray:
    """The turn for a yaw to the left, a lean ahead and a lean to the right, in degrees, along the last axis."""
    yaw, ahead, right = np.moveaxis(np.radians(degrees), -1, 0)
    return about(UP, yaw) @ about(np.array([1.0, 0, 0]), ahead) @ about(AHEAD, right)


def matrices(quaternions: np.ndarray) -> np.ndarray:
    x, y, z, w = np.moveaxis(unit(quaternions), -1, 0)
    return np.stack(
        [
            np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
            np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
            np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1),
        ],
        -2,
    )


def quaternions(turns: np.ndarray) -> np.ndarray:
    """Each neighbour along the first axis takes the short way round from the one before it."""
    m = np.moveaxis(turns, (-2, -1), (0, 1))
    grid = np.stack([1 + m[0, 0] - m[1, 1] - m[2, 2], 1 - m[0, 0] + m[1, 1] - m[2, 2], 1 - m[0, 0] - m[1, 1] + m[2, 2], 1 + m[0, 0] + m[1, 1] + m[2, 2]], -1)
    xy, xz, yz = m[0, 1] + m[1, 0], m[0, 2] + m[2, 0], m[1, 2] + m[2, 1]
    wx, wy, wz = m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]
    rows = np.stack([np.stack([grid[..., 0], xy, xz, wx], -1), np.stack([xy, grid[..., 1], yz, wy], -1), np.stack([xz, yz, grid[..., 2], wz], -1), np.stack([wx, wy, wz, grid[..., 3]], -1)], -2)
    found = unit(np.take_along_axis(rows, grid.argmax(-1)[..., None, None], -2)[..., 0, :])
    if len(found) > 1:
        flips = np.cumprod(np.where((found[1:] * found[:-1]).sum(-1) < 0, -1, 1), 0)
        found[1:] *= flips[..., None]
    return found


def turn_of(turns: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The axis and angle, from 0 to a half turn, of each of these turns."""
    found = quaternions(turns)
    found = found * np.where(found[..., 3:] < 0, -1, 1)
    return unit(found[..., :3]), 2 * np.arccos(np.clip(found[..., 3], -1, 1))


def share_of(turns: np.ndarray, share: float | np.ndarray) -> np.ndarray:
    """A share of each turn, about the same axis."""
    axes, angles = turn_of(turns)
    return about(axes, angles * share)


def twist_about(turns: np.ndarray, axis: np.ndarray) -> np.ndarray:
    """How far each turn turns about this axis, apart from how it tips it, in radians either way."""
    found = quaternions(turns)
    angle = 2 * np.arctan2(found[..., :3] @ axis, found[..., 3])
    return (angle + np.pi) % (2 * np.pi) - np.pi
