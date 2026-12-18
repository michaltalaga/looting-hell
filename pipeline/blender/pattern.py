"""A dress cut to one body: front, back and two set-in sleeves, each an outline of named edges, and the
seams that join them. Every size comes from the body's measurements and the garment's design numbers.

The design (a garment record's pattern, written by an LLM from the garment's description), in the units
a person reads it in:
- easeBust, easeWaist, easeHip: room round the body, percent of its girth there;
- flare: how many times wider than the hips the hem is;
- hemAboveFloor, neckWidth (past the neck's side), neckFrontDepth, neckBackDepth, armholeScoop: centimetres;
- sleeveLength: percent of the way down the upper arm to the elbow; sleeveEase: room round the arm, percent.
"""
import math

import numpy as np

import shapes
from measure import Measurements

CENTIMETRE = 0.01
PERCENT = 0.01

SHOULDER_PAST_JOINT = 0.035  # where the shoulder seam ends, past the shoulder joint
SHOULDER_ABOVE_TOP = 0.005
NECK_BELOW_JOINT = 0.005
ARMPIT_BELOW = 0.015
ARMHOLE_SQUARE = 0.4  # how far the armhole runs square to the shoulder before it curves, as a share of its drop
NECK_CURVE = 0.95
WAIST_AT_LEAST = 0.9  # of the bust's width: a kirtle isn't drawn in tighter than this
HIP_LINE_DROP = 0.08
HIP_FLARE_START = 1.02
HEM_RISE_REACH = 0.5  # the hem curves up to the side seam over this share of its half-width, so the two meet square
HEM_SQUARE = 1.2
HEM_MIDDLE = 0.4
SLEEVE_WIDTH_AT = 0.08  # down the arm from the shoulder joint, where the sleeve's width is measured
CUFF_ABOVE_ELBOW = 0.03
SLEEVE_PAST_ARM = 0.04
SLEEVE_TO_ARMHOLE = 0.8  # the sleeve's top at most this share of the armhole round, so its cap can rise and the head doesn't gather
CUFF_NARROWER = 0.9
CAP_TOP_FLAT = 0.5
CAP_SIDE = 0.6
CAP_START, CAP_STEP, CAP_MOST = 0.02, 0.002, 0.3



def metres(design: dict, key: str) -> float:
    return design[key] * CENTIMETRE


def share(design: dict, key: str) -> float:
    return design[key] * PERCENT


# Which edges are sewn together: (piece, edge, piece, edge, whether the second runs the other way).
SEAMS = [
    ("front", "shoulder_r", "back", "shoulder_r", False),
    ("front", "shoulder_l", "back", "shoulder_l", False),
    ("front", "side_r", "back", "side_r", False),
    ("front", "side_l", "back", "side_l", False),
    ("sleeve_r", "under_f", "sleeve_r", "under_b", True),
    ("sleeve_l", "under_f", "sleeve_l", "under_b", True),
    ("sleeve_r", "cap_f", "front", "armhole_r", False),
    ("sleeve_r", "cap_b", "back", "armhole_r", True),
    ("sleeve_l", "cap_f", "front", "armhole_l", True),
    ("sleeve_l", "cap_b", "back", "armhole_l", False),
]
TORSO_PIECES = ("front", "back")
SLEEVES = {"sleeve_r": 1, "sleeve_l": -1}  # which side of the body each goes on


class SleeveCut:
    """A sleeve's measurements, which placing it round the arm needs: half its width at the top and at the cuff, its cap's height, its length."""

    def __init__(self, half: float, cap: float, cuff_half: float, length: float):
        self.half, self.cap, self.cuff_half, self.length = half, cap, cuff_half, length


def cap_curve(half: float, cap: float) -> np.ndarray:
    """The front half of a sleeve's cap, from its top (flat across) to the underarm (meeting the underarm seam square)."""
    return shapes.cubic([0, 0], [half * CAP_TOP_FLAT, 0.0], [half * CAP_SIDE, cap], [half, cap])


def cap_height(sleeve: SleeveCut, across: float) -> float:
    """How far below the cap's top its curve is at this point across the sleeve."""
    line = cap_curve(sleeve.half, sleeve.cap)
    return float(np.interp(abs(across), line[:, 0], line[:, 1]))


def body_piece(m: Measurements, design: dict, front: bool) -> list:
    """The front or the back, neck to hem, without sleeves: edges in order round the outline."""
    neck_half = m.neck_half + metres(design, "neckWidth")
    neck_z = m.neck_z - NECK_BELOW_JOINT
    depth = metres(design, "neckFrontDepth" if front else "neckBackDepth")
    shoulder = np.array([m.shoulder_x + SHOULDER_PAST_JOINT, m.shoulder_top + SHOULDER_ABOVE_TOP])
    bust = m.girth(m.bust_z) / 4 * (1 + share(design, "easeBust"))
    waist = max(m.girth(m.waist_z) / 4 * (1 + share(design, "easeWaist")), bust * WAIST_AT_LEAST)
    hip = max(m.girth(m.hip_z, m.trunk) / 4 * (1 + share(design, "easeHip")), waist)
    hem_z = m.floor + metres(design, "hemAboveFloor")
    armpit = np.array([bust, m.armpit_z - ARMPIT_BELOW])
    along = (shoulder - (neck_half, neck_z)) / np.linalg.norm(shoulder - (neck_half, neck_z))
    down = np.array([along[1], -along[0]])
    armhole = shapes.cubic(shoulder, shoulder + down * (shoulder[1] - armpit[1]) * ARMHOLE_SQUARE, [bust - 2 * metres(design, "armholeScoop"), armpit[1]], armpit)
    hip_low = np.array([hip * HIP_FLARE_START, m.hip_z - HIP_LINE_DROP])
    corner_x = hip * design["flare"]
    out, drop = corner_x - hip_low[0], hem_z - hip_low[1]
    rise = HEM_RISE_REACH * corner_x * out / abs(drop)
    corner = np.array([corner_x, hem_z + rise])
    hem = shapes.cubic(corner, corner + np.array([drop, -out]) / math.hypot(out, drop) * rise * HEM_SQUARE, [corner_x * HEM_MIDDLE, hem_z], [0, hem_z])
    side = np.vstack([
        shapes.curve(armpit, [bust, (armpit[1] + m.waist_z) / 2], [waist, m.waist_z]),
        shapes.curve([waist, m.waist_z], [hip, m.hip_z], hip_low)[1:],
        [corner],
    ])
    right = [
        ("neck_r", shapes.curve([0, neck_z - depth], [neck_half * NECK_CURVE, neck_z - depth], [neck_half, neck_z])),
        ("shoulder_r", np.array([[neck_half, neck_z], shoulder])),
        ("armhole_r", armhole),
        ("side_r", side),
        ("hem_r", hem),
    ]
    lift = m.lift(front)
    right = [(name, np.stack([line[:, 0], [lift.up(z) for z in line[:, 1]]], 1)) for name, line in right]
    left = [(name[:-1] + "l", shapes.mirror(line)) for name, line in reversed(right)]
    return right + left


def sleeve_piece(m: Measurements, design: dict, armhole_front: float, armhole_back: float) -> tuple[list, SleeveCut]:
    """One set-in sleeve, `across` its width (0 at the cap's top) and down the arm: its cap's curve is as long as the armhole round,
    and split where the shoulder seam meets it in the front and back armholes' proportion, so neither half gathers."""
    room = 1 + share(design, "sleeveEase")
    armhole = armhole_front + armhole_back
    half = min(2 * math.pi * m.arm_radius(SLEEVE_WIDTH_AT) * room, armhole * SLEEVE_TO_ARMHOLE) / 2
    length = m.upper_arm * share(design, "sleeveLength") + SLEEVE_PAST_ARM
    cuff_half = min(math.pi * m.arm_radius(m.upper_arm - CUFF_ABOVE_ELBOW) * room, half * CUFF_NARROWER)

    def whole_cap(cap):
        return np.vstack([shapes.mirror(cap_curve(half, cap)), cap_curve(half, cap)[1:]])

    cap = CAP_START
    while cap < CAP_MOST and shapes.length(whole_cap(cap)) < armhole:
        cap += CAP_STEP
    whole = whole_cap(cap)
    after, split = shapes.point_along(whole, armhole_back / armhole)
    edges = [
        ("cap_f", np.vstack([[split], whole[after:]])),
        ("under_f", np.array([[half, cap], [cuff_half, length]])),
        ("cuff", np.array([[cuff_half, length], [-cuff_half, length]])),
        ("under_b", np.array([[-cuff_half, length], [-half, cap]])),
        ("cap_b", np.vstack([whole[:after], [split]])),
    ]
    return edges, SleeveCut(half, cap, cuff_half, length)


def dress(m: Measurements, design: dict) -> tuple[dict, SleeveCut]:
    """Every piece of the dress by name, and the sleeves' measurements."""
    front, back = body_piece(m, design, True), body_piece(m, design, False)
    sleeve, cut = sleeve_piece(m, design, shapes.length(dict(front)["armhole_r"]), shapes.length(dict(back)["armhole_r"]))
    return {"front": front, "back": back, **{name: sleeve for name in SLEEVES}}, cut
