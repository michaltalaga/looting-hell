"""Stoutness: how far every place of a build moves outward on someone very stout. One field for the body and for all it wears, so that a slider fattens both alike."""
import numpy as np

from build import Build
from cloth import on_left
from paint import rise

SOFTNESS = 0.030
"""How gently the trunk's fat runs over into the limbs', in metres."""
INWARD = 0.25
"""How much of a thigh's growth goes inward, where the other thigh is."""


def stout(build: Build, points: np.ndarray) -> np.ndarray:
    """How far each point moves, in metres, at full stoutness."""
    left = on_left(points)
    fields = [trunk(build, left), leg(build, left), arm(build, left), head(build, left)]
    away = np.stack([field[0] for field in fields], -1)
    shares = np.exp(-(away - away.min(-1, keepdims=True)) / SOFTNESS)
    shares /= shares.sum(-1, keepdims=True)
    moved = sum((share[:, None] * field[1] for share, field in zip(shares.T, fields)), start=np.zeros_like(points))
    # Nothing crosses the middle: what is on it stays on it.
    moved[:, 0] *= rise(np.abs(points[:, 0]), 0.0, 0.03)
    return moved * np.where(points[:, :1] < 0, (-1, 1, 1), 1)


Field = tuple[np.ndarray, np.ndarray]
"""How far each point is from a part of the body, and how that part would move it."""


def trunk(build: Build, points: np.ndarray) -> Field:
    x, y, z = points.T
    hips, waist, chest, shoulder, foot = (float(build.at(bone)[2]) for bone in ("thigh_l", "spine_02", "spine_03", "upperarm_l", "neck_01"))
    rings = np.array(build.shape.trunk)
    wide, back, deep = (np.interp(z, rings[:, 0], rings[:, column]) for column in (1, 2, 3))
    out = np.hypot(x / wide, (y - back) / deep)
    levels = [hips - 0.60, hips - 0.12, hips + 0.02, waist + 0.02, chest + 0.06, shoulder - 0.03, foot]
    front = np.interp(z, levels, [0.030, 0.048, 0.062, 0.088, 0.046, 0.016, 0.004])
    side = np.interp(z, levels, [0.030, 0.050, 0.056, 0.060, 0.034, 0.010, 0.004])
    behind = np.interp(z, levels, [0.030, 0.050, 0.056, 0.030, 0.024, 0.012, 0.004])
    way = np.stack([x, y - back, 0 * x], -1) / np.maximum(np.hypot(x, y - back), 1e-5)[:, None]
    ahead = np.clip(-way[:, 1], 0, 1) ** 2
    astern = np.clip(way[:, 1], 0, 1) ** 2
    grows = front * ahead + behind * astern + side * way[:, 0] ** 2
    apart = (out - 1) * np.minimum(wide, deep) + 0.5 * np.maximum(hips - 0.06 - z, 0)
    return apart, way * (grows * rise(out, 0.0, 0.6))[:, None]


def leg(build: Build, points: np.ndarray) -> Field:
    hip, knee, ankle = (build.at(bone) for bone in ("thigh_l", "calf_l", "foot_l"))
    away, along, way = from_line(points, np.array([hip, knee, ankle]))
    thick = build.shape.limbs * np.interp(along, [0, 1, 2], [0.080, 0.050, 0.036])
    grows = np.interp(along, [0, 0.35, 1, 1.35, 2], [0.034, 0.030, 0.012, 0.014, 0.003])
    way = way * np.where(way[:, :1] < 0, (INWARD, 1, 1), 1)
    return away - thick, way * (grows * rise(away, 0.0, 0.03))[:, None]


def arm(build: Build, points: np.ndarray) -> Field:
    shoulder, elbow, wrist = (build.at(bone) for bone in ("upperarm_l", "lowerarm_l", "hand_l"))
    away, along, way = from_line(points, np.array([shoulder, elbow, wrist, build.tip("middle_03_l")]))
    thick = build.shape.limbs * np.interp(along, [0, 1, 2, 3], [0.050, 0.036, 0.026, 0.040])
    grows = np.interp(along, [0, 0.45, 1, 1.35, 1.9], [0.012, 0.022, 0.010, 0.014, 0.0])
    return away - thick, way * (grows * rise(away, 0.0, 0.03))[:, None]


def head(build: Build, points: np.ndarray) -> Field:
    """Jowls and a thick neck; from the cheekbones up nothing changes, so that every hat still fits."""
    foot, top = build.at("neck_01"), build.at("head")
    away, _, way = from_line(points, np.array([foot, top, build.head.there((0, 0, 0.06))]))
    own = build.head.own(points)[:, 2]
    grows = 0.013 * rise(own, -0.010, -0.075) * rise(points[:, 2], foot[2] - 0.03, foot[2] + 0.03)
    return away - 0.060, way * (grows * rise(away, 0.0, 0.03))[:, None]


def from_line(points: np.ndarray, line: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """How far each point is from a line of pieces, how many pieces along it, and the way straight off it."""
    best, along_best, way_best = np.full(len(points), 9.0), np.zeros(len(points)), np.zeros_like(points)
    for index, (start, end) in enumerate(zip(line[:-1], line[1:])):
        along = end - start
        share = np.clip((points - start) @ along / (along @ along), 0, 1)
        off = points - start - share[:, None] * along
        away = np.linalg.norm(off, axis=-1)
        nearer = away < best
        best = np.where(nearer, away, best)
        along_best = np.where(nearer, index + share, along_best)
        way_best = np.where(nearer[:, None], off / np.maximum(away, 1e-5)[:, None], way_best)
    return best, along_best, way_best
