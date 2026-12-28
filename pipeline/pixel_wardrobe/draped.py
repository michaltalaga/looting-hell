"""Shapes that several pieces are made of."""
from collections.abc import Callable
from typing import Any

import numpy as np
from forms import Form, unit
from stand import Stand
from weights import HANGS_FROM, hanging_shares

Limit = Callable[[np.ndarray], np.ndarray]
"""How far past an end points are; less than 0 within it."""
Ring = tuple[float, float, float, float]
"""How high a ring of cloth is, how wide, how deep, and how far ahead its middle lies."""


def hanging(stand: Stand) -> Callable[[np.ndarray], np.ndarray]:
    """How cloth that hangs from the waist moves."""
    hips, knees = stand.at("thigh_l")[1], stand.at("calf_l")[1]
    return lambda points: hanging_shares(points[:, 0], points[:, 1], hips, knees)


def bell(stand: Stand, rings: list[Ring], paint: str, **more: Any) -> Form:
    """Cloth all round the body through these rings, solid within; it hangs from the waist unless told what else it moves with."""
    high, wide, deep, ahead = np.array(sorted(rings), np.float32).T

    def distance(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        broad, long, middle = (np.interp(y, high, values) for values in (wide, deep, ahead))
        near = np.hypot(x / broad, (z - middle) / long)
        slope = np.hypot(x / broad**2, (z - middle) / long**2)
        out = near * (near - 1) / np.maximum(slope, 1e-6)
        return np.maximum.reduce([np.where(near < 1e-3, -np.minimum(broad, long), out) * 0.92, high[0] - y, y - high[-1]])

    low = np.array([-wide.max(), high[0], (ahead - deep).min()], np.float32)
    top = np.array([wide.max(), high[-1], (ahead + deep).max()], np.float32)
    more.setdefault("bones", HANGS_FROM)
    more.setdefault("follow", hanging(stand))
    return Form(distance, low, top, paint=paint, **more)


def within(form: Form, *limits: Limit) -> Form:
    """A form with only what lies inside every limit left."""
    return form.but(distance=lambda points: np.maximum.reduce([form.distance(points), *(limit(points) for limit in limits)]))


def torn(form: Form, *holes: Form) -> Form:
    """A form with what lies in the holes gone."""
    return within(form, *(lambda points, hole=hole: -hole.distance(points) for hole in holes))


def ahead_of(place: np.ndarray, way: tuple[float, float, float]) -> Limit:
    """A limit: only what lies further than this place, going this way."""
    end, forward = np.asarray(place, np.float32), unit(way)
    return lambda points: (end - points) @ forward


def stripe(start: np.ndarray, end: np.ndarray, wide: float, bones: str, paint: str) -> Form:
    """A straight stripe seen from the front or the back, as deep as the figure: for marks."""
    one, other = np.asarray(start, np.float32), np.asarray(end, np.float32)
    along = (other - one)[:2]

    def distance(points: np.ndarray) -> np.ndarray:
        off = points[:, :2] - one[:2]
        share = np.clip(off @ along / (along @ along), 0, 1)
        return np.linalg.norm(off - share[:, None] * along, axis=-1) - wide / 2

    return Form(distance, np.minimum(one, other) - 1, np.maximum(one, other) + 1, (bones,), paint)
