"""Recolours a texture's cloth while keeping its painted shading: pure numpy, so it runs in Blender's own Python.

A kit's pieces share one texture per outfit, each piece in its own area of it. Inside a piece's area the
texture's colours fall into a few zones (k-means); the biggest zone and the zones of the same colour family
are the piece's cloth. Each of its pixels keeps its own lightness and tint relative to the zone's mean, around
the new colour, so folds and stitching stay. Work is in CIE Lab, where those offsets look even.
"""
import numpy as np

ZONES = 5  # colour zones found in a piece's area
ROUNDS = 20  # k-means rounds
FAMILY_REACH = 8.0  # how far (in Lab's a-b plane) a zone may sit from the biggest one and still be the same cloth
FAMILY_SHARE = 0.5  # ... or this share of the biggest zone's own colourfulness, for a strongly coloured cloth
FAMILY_LIGHTNESS = 35.0  # and at most this much lighter or darker
TINT_KEPT = 0.5  # how much of each pixel's own tint, relative to the zone's mean, stays on the new colour
EDGE_PIXELS = 2  # an area is grown by this much, so texture filtering at its edges reads the new colour too

_WHITE = np.array([0.95047, 1.0, 1.08883])
_TO_XYZ = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])


def _linear(srgb: np.ndarray) -> np.ndarray:
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def _srgb(linear: np.ndarray) -> np.ndarray:
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)


def to_lab(srgb: np.ndarray) -> np.ndarray:
    """sRGB from 0 to 1, in the last axis, to L (0 to 100), a, b."""
    xyz = _linear(srgb) @ _TO_XYZ.T / _WHITE
    f = np.where(xyz > (6 / 29) ** 3, np.cbrt(xyz), xyz / (3 * (6 / 29) ** 2) + 4 / 29)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)


def from_lab(lab: np.ndarray) -> np.ndarray:
    fy = (lab[..., 0] + 16) / 116
    f = np.stack([fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200], axis=-1)
    xyz = np.where(f > 6 / 29, f ** 3, 3 * (6 / 29) ** 2 * (f - 4 / 29)) * _WHITE
    return _srgb(xyz @ np.linalg.inv(_TO_XYZ).T)


def area_mask(triangles: np.ndarray, size: int) -> np.ndarray:
    """The pixels a piece's UV triangles (n x 3 x 2, v up) cover in a square texture of this size, rows from the top."""
    mask = np.zeros((size, size), dtype=bool)
    points = np.stack([triangles[..., 0] * size, (1 - triangles[..., 1]) * size], axis=-1) - 0.5
    for (ax, ay), (bx, by), (cx, cy) in points:
        x0, x1 = int(max(np.floor(min(ax, bx, cx)), 0)), int(min(np.ceil(max(ax, bx, cx)), size - 1))
        y0, y1 = int(max(np.floor(min(ay, by, cy)), 0)), int(min(np.ceil(max(ay, by, cy)), size - 1))
        if x1 < x0 or y1 < y0:
            continue
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(area) < 1e-12:
            continue
        ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1]
        w1 = ((xs - ax) * (cy - ay) - (cx - ax) * (ys - ay)) / area
        w2 = ((bx - ax) * (ys - ay) - (xs - ax) * (by - ay)) / area
        inside = (w1 >= -0.01) & (w2 >= -0.01) & (w1 + w2 <= 1.01)
        mask[y0:y1 + 1, x0:x1 + 1] |= inside
    return grown(mask, EDGE_PIXELS)


def grown(mask: np.ndarray, pixels: int) -> np.ndarray:
    out = mask.copy()
    for _ in range(pixels):
        step = out.copy()
        step[1:] |= out[:-1]
        step[:-1] |= out[1:]
        step[:, 1:] |= out[:, :-1]
        step[:, :-1] |= out[:, 1:]
        out = step
    return out


def zones(lab: np.ndarray, count: int = ZONES) -> tuple[np.ndarray, np.ndarray]:
    """k-means of Lab colours (n x 3), started from lightness quantiles so it gives the same zones each time: centres, and each colour's zone."""
    order = np.argsort(lab[:, 0])
    centres = lab[order[np.linspace(0, len(lab) - 1, count).astype(int)]].copy()
    label = np.zeros(len(lab), dtype=int)
    for _ in range(ROUNDS):
        label = ((lab[:, None, :] - centres[None]) ** 2).sum(2).argmin(1)
        for zone in range(count):
            if (label == zone).any():
                centres[zone] = lab[label == zone].mean(0)
    return centres, label


def family(centres: np.ndarray, label: np.ndarray, near: np.ndarray | None = None) -> np.ndarray:
    """The zones of one cloth: the biggest zone (or the one nearest a sample colour, in Lab) and those of its colour family."""
    shares = np.bincount(label, minlength=len(centres))
    core = int(np.argmin(((centres - near) ** 2).sum(1))) if near is not None else int(np.argmax(shares))
    reach = max(FAMILY_REACH, FAMILY_SHARE * float(np.hypot(*centres[core, 1:])))
    tint_distance = np.hypot(centres[:, 1] - centres[core, 1], centres[:, 2] - centres[core, 2])
    return (tint_distance <= reach) & (np.abs(centres[:, 0] - centres[core, 0]) <= FAMILY_LIGHTNESS) & (shares > 0)


def recoloured(lab: np.ndarray, target: np.ndarray) -> np.ndarray:
    """Lab colours (n x 3) moved to a target Lab colour, each keeping its offset from their mean: all of its lightness, part of its tint."""
    offset = lab - lab.mean(0)
    offset[:, 1:] *= TINT_KEPT
    out = target + offset
    out[:, 0] = np.clip(out[:, 0], 0, 100)
    return out


def recolour_area(image: np.ndarray, mask: np.ndarray, colour, sample=None) -> int:
    """Recolours, in place, the cloth of the area a mask gives (or the zone nearest a sample colour): image rows x columns x 3, sRGB from 0 to 1. Gives the pixels changed."""
    if not mask.any():
        return 0
    lab = to_lab(image[mask])
    centres, label = zones(lab)
    near = to_lab(np.asarray(sample, dtype=float)) if sample is not None else None
    chosen = family(centres, label, near)[label]
    if not chosen.any():
        return 0
    lab[chosen] = recoloured(lab[chosen], to_lab(np.asarray(colour, dtype=float)))
    pixels = image[mask]
    pixels[chosen] = from_lab(lab[chosen])
    image[mask] = pixels
    return int(chosen.sum())
