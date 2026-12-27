"""The hellhound for pixel art: a black beast with a bare white muzzle, ears like knives, spikes down its spine, and ribs
over embers in its torn flank."""
from dataclasses import dataclass

import numpy as np
from by_hand import line, patches
from forms import Form, ball, both, hoop, limb, placed, unit
from heads import both_marks
from paints import BLOOD, BONE, EMBER, FLAME, FUR, INSIDE, PALETTE, RUSTED
from pixel_model import Pixels, beads
from proportions import Growth
from stand import Face, Mark, Sculpted, Stand

from rig import UPRIGHT
from stances import HELLHOUND

FUR_DARK, RAW, CLAW = "fur-dark", "raw", "claw"
COLOURS = PALETTE | {FUR: "#46342e", FUR_DARK: "#2a1e1b", RAW: "#8e2a1e", BONE: "#e2d2a8", CLAW: "#a08a68", RUSTED: "#8a5236"}
LIFT = 14
"""How far its head is tipped back, in degrees."""
GROWTHS = (Growth("head", 1.35, 1.35, LIFT),)


@dataclass
class OnFourLegs(Stand):
    """What a hound is sculpted on: it is measured beside the dog whose bones it has, and its head is before it, not above it."""

    def __post_init__(self) -> None:
        super().__post_init__()
        self.size = HELLHOUND.size

    @property
    def head_axes(self) -> np.ndarray:
        sine, cosine = np.sin(np.radians(LIFT)), np.cos(np.radians(LIFT))
        return np.array([[1, 0, 0], [0, cosine, sine], [0, -sine, cosine]], np.float32)

    def is_head(self, points: np.ndarray) -> np.ndarray:
        """Everything before the nape."""
        return points[:, 2] > self.bones["head"][0][2] - 0.10


def body() -> list[Form]:
    """All but its head, along the dog's own axes: to its left, behind it, and up."""
    tufts = [limb([(0, along, high), (0, along + 0.035, high + 0.055), (0, along + 0.105, high + 0.085)], [0.050, 0.036, 0.006], ("neck", "chest"), FUR_DARK) for along, high in ((-0.340, 0.690), (-0.265, 0.670))]
    spikes = [limb([(0, along, high), (0, along + 0.045, high + 0.090)], [0.024, 0.005], bone, BONE) for along, high, bone in ((-0.165, 0.655, "chest"), (-0.075, 0.635, "chest"), (0.015, 0.600, "spine"), (0.105, 0.580, "spine"), (0.195, 0.575, "hips"))]
    fore = [
        limb([(0.075, -0.185, 0.500), (0.088, -0.165, 0.360), (0.088, -0.142, 0.265)], [(0.045, 0.075), (0.038, 0.050), (0.032, 0.036)], ("foreleg_up_L",), FUR, melt=0.03),
        limb([(0.088, -0.140, 0.270), (0.088, -0.195, 0.110), (0.088, -0.210, 0.050)], [0.034, 0.028, 0.032], ("foreleg_low_L",), FUR, melt=0.015),
        limb([(0.088, -0.130, 0.300), (0.090, -0.070, 0.275)], [0.026, 0.005], "foreleg_low_L", FUR_DARK),
        ball((0.089, -0.235, 0.034), (0.046, 0.058, 0.034), "forepaw_L", FUR),
        ball((0.089, -0.283, 0.020), (0.040, 0.026, 0.020), "forepaw_L", CLAW),
    ]
    hind = [
        ball((0.066, 0.262, 0.440), (0.052, 0.092, 0.120), ("hips", "thigh_L"), FUR, melt=0.03),
        limb([(0.080, 0.255, 0.400), (0.090, 0.203, 0.292)], [(0.046, 0.066), (0.036, 0.042)], ("thigh_L",), FUR, melt=0.03),
        limb([(0.090, 0.203, 0.292), (0.090, 0.345, 0.158)], [0.040, 0.027], ("shin_L",), FUR, melt=0.02),
        limb([(0.090, 0.354, 0.165), (0.090, 0.300, 0.045)], [0.027, 0.030], ("foot_L",), FUR, melt=0.01),
        limb([(0.092, 0.325, 0.420), (0.096, 0.400, 0.360)], [0.036, 0.006], "thigh_L", FUR_DARK),
        ball((0.089, 0.268, 0.034), (0.044, 0.056, 0.034), "foot_L", FUR),
        ball((0.089, 0.222, 0.020), (0.038, 0.024, 0.020), "foot_L", CLAW),
    ]
    return [
        ball((0, -0.100, 0.505), (0.108, 0.200, 0.148), ("chest", "spine"), FUR),
        limb([(0, 0.000, 0.540), (0, 0.170, 0.530), (0, 0.290, 0.520)], [(0.085, 0.090), (0.062, 0.062), (0.072, 0.072)], ("chest", "spine", "hips"), FUR, melt=0.04),
        limb([(0, -0.190, 0.575), (0, -0.290, 0.610), (0, -0.420, 0.670)], [0.098, 0.086, 0.078], ("chest", "neck", "head"), FUR, melt=0.04),
        limb([(0, 0.330, 0.550), (0, 0.420, 0.575), (0, 0.560, 0.630), (0, 0.720, 0.710)], [0.040, 0.034, 0.034, 0.005], ("hips", "tail_1", "tail_2"), FUR_DARK),
        *both(*fore, *hind),
        *tufts,
        *spikes,
        *[limb([(0, along, high), (0, along + 0.050, high - 0.075), (0, along + 0.110, high - 0.105)], [0.022, 0.015, 0.003], bone, FUR_DARK) for along, high, bone in ((0.475, 0.600, "tail_1"), (0.575, 0.640, "tail_2"), (0.660, 0.680, "tail_2"))],
    ]


def wounds() -> list[Mark]:
    """The torn flank, with embers behind the ribs, and a raw haunch; on its left the ribs show only as furrows. Its fur is singed, parted at the joints, and gone between its toes."""
    ribs = [limb([(-0.13, along + 0.012, 0.618), (-0.13, along, 0.530), (-0.13, along - 0.026, 0.440)], [0.0100, 0.0115, 0.0085], "chest", BONE) for along in (-0.135, -0.090, -0.045, 0.000, 0.045)]
    furrows = [limb([(0.13, along + 0.012, 0.590), (0.13, along, 0.520), (0.13, along - 0.024, 0.440)], [0.0050, 0.0075, 0.0050], "chest", INSIDE) for along in (-0.150, -0.105, -0.060, -0.015, 0.030)]
    side = lambda form: form.but(distance=lambda points: form.distance(np.c_[np.sign(points[:, 0]) * 0.13, points[:, 1:]]), low=form.low - (0.2, 0, 0), high=form.high + (0.2, 0, 0))
    torn = side(ball((-0.13, -0.045, 0.525), (0.10, 0.125, 0.095), "chest", RAW))
    fire = side(ball((-0.13, -0.045, 0.510), (0.10, 0.085, 0.055), "chest", EMBER))
    haunch = side(ball((0.13, 0.265, 0.455), (0.10, 0.052, 0.065), "hips", RAW))
    core = side(ball((-0.13, -0.045, 0.505), (0.10, 0.050, 0.028), "chest", FLAME))
    toes = [line([(x, along, 0.062), (x, along - 0.045, 0.040), (x, along - 0.060, 0.010)], 0.009, "forepaw_L", -3, (FUR, CLAW)) for along in (-0.235, 0.268) for x in (0.075, 0.103)]
    strands = [line([(0.10, along, high), (0.10, along + 0.045, high - 0.075)], 0.010, "chest", tone, (FUR,)) for along, high, tone in ((-0.225, 0.600, -2), (-0.250, 0.520, -1), (-0.195, 0.470, -2), (0.235, 0.520, -1), (0.300, 0.500, -2), (0.265, 0.420, 1), (-0.160, 0.400, -2), (0.245, 0.345, -2))]
    return [
        patches(0.075, 0.34, 6, on=(FUR,), tone=-1),
        *both_marks(*toes, *(Mark(side(mark.form), mark.on, tone=mark.tone) for mark in strands)),
        Mark(torn, (FUR,)),
        Mark(fire, (RAW,)),
        Mark(core, (EMBER,)),
        *(Mark(side(form), (RAW, EMBER, FLAME)) for form in ribs),
        *(Mark(side(form), (FUR,), tone=-2) for form in furrows),
        Mark(haunch, (FUR,)),
        *(Mark(side(limb([(0.13, along, 0.500), (0.13, along + 0.018, 0.415)], [0.006, 0.004], "hips", INSIDE)), (RAW,), tone=-2) for along in (0.245, 0.270, 0.292)),
    ]


def collar(stand: Stand) -> list[Form]:
    """Iron with spikes as long as fingers, and what is left of a chain, round the neck where it is carried."""
    middle, way = stand.at("neck") * 0.45 + stand.at("head") * 0.55, unit(stand.at("head") - stand.at("neck"))
    wide = 0.092 * stand.size
    side, up = np.array([1.0, 0, 0]), unit(np.cross(way, (1, 0, 0)))
    up = up if up[1] > 0 else -up
    spikes = []
    for turn in np.radians((0, 60, 120, 180, 240, 300)):
        out = np.sin(turn) * side + np.cos(turn) * up
        spikes.append(limb([middle + wide * out, middle + (wide + 0.075) * out], [0.028, 0.006], "neck", BONE))
    chain = beads([middle - (wide + 0.035) * up - np.array([0, 0.066 * step, 0.004 * step]) for step in range(4)], 0.034, "neck")
    return [hoop(middle, way, (wide, wide), 0.045, 0.066, "neck", RUSTED), *spikes, *chain]


def head(stand: Stand) -> Sculpted:
    """Along the head's own axes from its joint: to its left, up, and ahead."""
    clay = [
        ball((0, 0.060, 0.030), (0.118, 0.108, 0.130), "head", FUR),
        limb([(0, 0.035, 0.110), (0, 0.010, 0.330)], [(0.076, 0.060), (0.054, 0.042)], "head", BONE, melt=0.012),
        ball((0, 0.032, 0.368), (0.034, 0.026, 0.024), "head", INSIDE),
        limb([(0, -0.050, 0.050), (0, -0.105, 0.290)], [(0.062, 0.030), (0.040, 0.024)], "jaw", BONE),
        limb([(0, -0.030, 0.050), (0, -0.065, 0.250)], [(0.048, 0.030), (0.030, 0.022)], "jaw", INSIDE),
        *both(
            ball((0.074, 0.005, 0.055), (0.048, 0.060, 0.070), "head", FUR, melt=0.02),
            limb([(0.016, 0.118, 0.140), (0.066, 0.140, 0.120), (0.120, 0.172, 0.050)], [0.026, 0.032, 0.014], "head", FUR_DARK),
            limb([(0.066, 0.140, -0.010), (0.100, 0.260, -0.030), (0.118, 0.375, -0.070)], [(0.050, 0.028), (0.046, 0.024), (0.007, 0.007)], "ear_L", FUR),
            limb([(0.040, 0.000, 0.315), (0.042, -0.085, 0.322)], [0.021, 0.006], "head", BONE),
            limb([(0.056, 0.000, 0.215), (0.058, -0.055, 0.220)], [0.019, 0.006], "head", BONE),
            limb([(0.030, -0.090, 0.270), (0.031, -0.015, 0.275)], [0.019, 0.006], "jaw", BONE),
            limb([(0.044, -0.070, 0.180), (0.046, -0.015, 0.185)], [0.018, 0.006], "jaw", BONE),
        ),
    ]
    marks = [
        *(Mark(form, (FUR, BONE)) for form in both(ball((0.066, 0.082, 0.135), (0.048, 0.034, 0.060), "head", INSIDE))),
        *(Mark(form, (FUR,)) for form in both(limb([(0.076, 0.165, 0.030), (0.104, 0.275, 0.010)], [0.026, 0.012], "ear_L", RAW))),
        Mark(ball((0, -0.030, 0.345), (0.080, 0.040, 0.075), "head", BLOOD), (BONE,)),
        Mark(ball((0, -0.115, 0.250), (0.080, 0.030, 0.090), "jaw", BLOOD), (BONE,)),
        Mark(ball((0, 0.080, 0.105), (0.040, 0.070, 0.055), "head", RAW), (BONE,)),
        *both_marks(
            line([(0.018, 0.034, 0.385), (0.030, 0.026, 0.375)], 0.015, "head", -4),
            line([(0.050, 0.075, 0.200), (0.034, 0.060, 0.245), (0.044, 0.045, 0.290)], 0.008, "head", -2, (BONE,)),
            line([(0.072, 0.040, 0.170), (0.066, 0.020, 0.230)], 0.009, "head", -2, (BONE,)),
            line([(0.060, -0.075, 0.120), (0.050, -0.092, 0.200)], 0.008, "jaw", -2, (BONE,)),
        ),
    ]
    on = lambda form: placed(form, stand.bones["head"][0], 1.06, stand.head_axes)
    return Sculpted([on(form) for form in clay], [Mark(on(mark.form), mark.on, mark.facing, tone=mark.tone) for mark in marks], Face((0.064, 0.080, 0.140), (0.038, 0.030), "#ff9a2a"))


def shapes(stand: Stand) -> Sculpted:
    on = lambda form: placed(form, (0, 0, 0), stand.size, UPRIGHT.T)
    skull = head(stand)
    return Sculpted([*(on(form) for form in body()), *collar(stand), *skull.forms], [*(Mark(on(mark.form), mark.on, tone=mark.tone) for mark in wounds()), *skull.marks], skull.face)


PIXELS = Pixels(shapes, COLOURS, GROWTHS, OnFourLegs)
