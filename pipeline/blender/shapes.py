"""Flat outlines a sewing pattern is drawn with: curves, lengths along a line of points, mirrored halves."""
import numpy as np

CURVE_POINTS = 20


def curve(a, b, c, n: int = CURVE_POINTS) -> np.ndarray:
    """A quadratic Bezier from a to c, pulled towards b."""
    t = np.linspace(0, 1, n)[:, None]
    a, b, c = (np.array(p, float) for p in (a, b, c))
    return (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c


def cubic(a, b, c, d, n: int = CURVE_POINTS) -> np.ndarray:
    """A cubic Bezier from a to d: it leaves a towards b and reaches d from c."""
    t = np.linspace(0, 1, n)[:, None]
    a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d


def length(points) -> float:
    return float(np.sum(np.linalg.norm(np.diff(np.asarray(points, float), axis=0), axis=1)))


def resample(points, segments: int) -> np.ndarray:
    """The same line as segments + 1 points, evenly spaced along it."""
    points = np.asarray(points, float)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    at = np.linspace(0, run[-1], segments + 1)
    return np.stack([np.interp(at, run, points[:, k]) for k in range(points.shape[1])], 1)


def point_along(points, share: float) -> tuple[int, np.ndarray]:
    """The point this share of the way along a line, and the index of the first point after it."""
    points = np.asarray(points, float)
    steps = np.linalg.norm(np.diff(points, axis=0), axis=1)
    run = np.concatenate([[0], np.cumsum(steps)])
    at = run[-1] * share
    after = int(min(max(np.searchsorted(run, at), 1), len(points) - 1))
    t = (at - run[after - 1]) / max(steps[after - 1], 1e-9)
    return after, points[after - 1] + (points[after] - points[after - 1]) * t


def mirror(points) -> np.ndarray:
    """The other half's line: flipped across the middle and run the other way, so a piece's outline goes round in one direction."""
    flipped = np.array(points, float)
    flipped[:, 0] *= -1
    return flipped[::-1]
