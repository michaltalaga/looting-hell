"""Where each cut piece starts before it is sewn: wrapped round the body part it covers, off the skin,
with its seams already close, as garment tools place pieces at "arrangement points". A piece that started
flat beside the body would sew its seams straight through an arm."""
import math

import numpy as np
from mathutils import Vector

import pattern
from measure import Measurements

GAP = 0.025  # how far off the skin a piece starts, metres
CLEARANCE = 0.6  # of the gap: nothing starts closer to the skin than this
ELLIPSE_POINTS = 64
ROW_ROUNDING = 3  # rows of a piece at the same height (to the millimetre) share one ellipse
FALLBACK_HALF_WIDTH = 0.2
FALLBACK_DEPTH = 0.1
ARMPIT_ROW_BELOW = 0.002
SLEEVE_BEND = 0.10  # how far down the arm a sleeve bends from its armhole to the tube round the arm, metres
WIDE_SEAM = 0.02  # a seam whose sides start further apart than this is drawn together first
SEAM_PULL_REACH = 0.10  # how far across a piece the cloth is dragged along with such a seam, metres


def half_ellipse(a: float, b: float) -> tuple[np.ndarray, np.ndarray]:
    """The front (or back) half of an ellipse round the body, from one side to the other, and the distance along it to each point."""
    t = np.linspace(-math.pi / 2, math.pi / 2, ELLIPSE_POINTS)
    points = np.stack([a * np.sin(t), b * np.cos(t)], 1)
    return points, np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])


def row_half_width(ring: np.ndarray, z: float) -> float | None:
    """How far the outline reaches to the side at this height."""
    reach = []
    for i in range(len(ring)):
        (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % len(ring)]
        if (y1 - z) * (y2 - z) <= 0 and y1 != y2:
            reach.append(x1 + (x2 - x1) * (z - y1) / (y2 - y1))
    return max(reach) if reach else None


def push_out(m: Measurements, points: np.ndarray) -> np.ndarray:
    """Any point inside the body, or too near its skin, moved out along the skin's normal."""
    for i, point in enumerate(points):
        nearest, normal, _, _ = m.surface.find_nearest(Vector(point))
        if nearest is not None and (Vector(point) - nearest).dot(normal) < GAP * CLEARANCE:
            points[i] = tuple(nearest + normal * GAP * CLEARANCE)
    return points


def torso_piece(m: Measurements, points: np.ndarray, ring: np.ndarray, front: bool) -> np.ndarray:
    """Each row of the front or back wraps half an ellipse round the body at its height. Below the armholes the two pieces meet
    at the sides; above them a row spreads only as wide as at the armpit, so the armholes stay in front of and behind the arm."""
    lift = m.lift(front)
    armpit_z = lift.up(m.armpit_z - pattern.ARMPIT_BELOW)
    armpit_half = row_half_width(ring, armpit_z - ARMPIT_ROW_BELOW) or FALLBACK_HALF_WIDTH
    rows = {}
    placed = np.zeros((len(points), 3))
    for i, (x, z) in enumerate(points):
        key = round(z, ROW_ROUNDING)
        if key not in rows:
            half = row_half_width(ring, z) or abs(x) or FALLBACK_HALF_WIDTH
            if z > armpit_z:
                half = max(half, armpit_half)
            width, front_depth, back_depth = m.extent(lift.down(z)) or (half, FALLBACK_DEPTH, FALLBACK_DEPTH)
            rows[key] = (half, *half_ellipse(width + GAP, (front_depth if front else back_depth) + GAP))
        half, ellipse, run = rows[key]
        along = (x + half) / (2 * half) * run[-1]
        across, out = np.interp(along, run, ellipse[:, 0]), np.interp(along, run, ellipse[:, 1])
        placed[i] = (across, m.centre_y - out if front else m.centre_y + out, lift.down(z))
    return push_out(m, placed)


def armhole_ring(angles: list, positions: list):
    """Where on the bodice each angle round a sleeve's cap is sewn."""
    order = np.argsort(angles)
    angles, positions = np.asarray(angles)[order], np.asarray(positions)[order]
    return lambda angle: np.array([np.interp(angle, angles, positions[:, k]) for k in range(3)])


def sleeve(m: Measurements, points: np.ndarray, cut: pattern.SleeveCut, side: int, armhole) -> np.ndarray:
    """A sleeve as a tube round the upper arm: across it goes round the arm (the cap's top over the arm, the underarm seam beneath,
    its front half in front), down it goes down the arm from the cap's curve. Near the cap the tube bends to the armhole it is
    sewn to, so no seam starts across the arm."""
    axis, start = m.arm_axis.copy(), m.arm_start.copy()
    axis[0] *= side
    start[0] *= side
    up = np.array([0.0, 0.0, 1.0]) - axis * axis[2]
    up /= np.linalg.norm(up)
    forward = np.cross(axis, up)
    if forward[1] > 0:
        forward = -forward  # the body faces -y
    placed = np.zeros((len(points), 3))
    for i, (across, down) in enumerate(points):
        width = cut.half if down <= cut.cap else cut.half + (cut.cuff_half - cut.half) * (down - cut.cap) / max(cut.length - cut.cap, 1e-6)
        angle = math.pi * max(-1.0, min(1.0, across / width))
        along = max(0.0, down - pattern.cap_height(cut, across))
        radius = max(width / math.pi, m.arm_radius(along) + GAP * CLEARANCE)
        round_arm = radius * (math.cos(angle) * up + math.sin(angle) * forward)
        bend = min(1.0, along / SLEEVE_BEND)
        bend = bend * bend * (3 - 2 * bend)
        placed[i] = start + axis * along + round_arm + (1 - bend) * (armhole(angle) - (start + round_arm))
    return placed


def draw_wide_seams_together(m: Measurements, seams: list, pairs_of, flat: dict, placed: dict) -> None:
    """Seams whose sides start far apart (the shoulders: front and back meet over the shoulder's ridge) are drawn together before
    the simulation: both sides move to where they meet, dragging the cloth near them along, less the further it is on the cut."""
    moves = {name: (np.zeros_like(placed[name]), np.zeros(len(placed[name]))) for name in placed}
    for piece_a, edge_a, piece_b, edge_b, reverse in seams:
        for i, j in pairs_of(piece_a, edge_a, piece_b, edge_b, reverse):
            gap = placed[piece_b][j] - placed[piece_a][i]
            if np.linalg.norm(gap) < WIDE_SEAM:
                continue
            for name, k, shift in ((piece_a, i, gap / 2), (piece_b, j, -gap / 2)):
                distance = np.linalg.norm(flat[name][0] - flat[name][0][k], axis=1)
                weight = np.clip(1 - distance / SEAM_PULL_REACH, 0, 1) ** 2
                moves[name][0][:] += weight[:, None] * shift
                moves[name][1][:] += weight
    for name, (shift, weight) in moves.items():
        moved = weight > 0
        placed[name][moved] += shift[moved] / np.maximum(weight[moved], 1)[:, None]
        placed[name] = push_out(m, placed[name])
