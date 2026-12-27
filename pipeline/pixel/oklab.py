"""Colours to and from Oklab, where a step of lightness looks alike in every colour."""
import numpy as np

TO_CONES = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
TO_LAB = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])


def from_code(code: str) -> np.ndarray:
    """A colour written as #rrggbb, as its three sRGB bytes."""
    return np.array([int(code[at : at + 2], 16) for at in (1, 3, 5)], np.uint8)


def to_light(colours: np.ndarray) -> np.ndarray:
    """sRGB bytes as shares of linear light."""
    share = np.asarray(colours) / 255
    return np.where(share <= 0.04045, share / 12.92, ((share + 0.055) / 1.055) ** 2.4)


def from_light(light: np.ndarray) -> np.ndarray:
    """Shares of linear light as sRGB bytes."""
    light = np.clip(light, 0, 1)
    return np.rint(np.where(light <= 0.0031308, light * 12.92, 1.055 * light ** (1 / 2.4) - 0.055) * 255).astype(np.uint8)


def from_rgb(colours: np.ndarray) -> np.ndarray:
    """Rows of sRGB bytes as rows of lightness and two hues."""
    return np.cbrt(to_light(colours) @ TO_CONES.T) @ TO_LAB.T


def to_rgb(labs: np.ndarray) -> np.ndarray:
    return from_light((labs @ np.linalg.inv(TO_LAB).T) ** 3 @ np.linalg.inv(TO_CONES).T)
