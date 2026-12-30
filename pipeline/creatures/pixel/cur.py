"""The camp's stray for pixel art: a pale, bony cur with a black back and a black eye, sores on its flanks, one ear up and
one down, and the rope it bit through hanging from its neck."""
from forms import Form, ball, both, hoop, limb, unit
from by_hand import line, patches
from heads import both_marks
from noise import blotches
from paints import BONE, FUR, INSIDE, PALETTE
from pixel_model import Pixels
from stand import Face, Mark, Sculpted, Stand

from four_legs import CLAW, FUR_DARK, GROWTHS, OnFourLegs, legs, on_head, on_side, standing

SORE, MUZZLE, ROPE = "sore", "muzzle", "rope"
COLOURS = PALETTE | {FUR: "#a08157", FUR_DARK: "#33261e", MUZZLE: "#cbb990", CLAW: "#3d2e24", SORE: "#96503f", ROPE: "#6b5136"}


def body() -> list[Form]:
    """All but its head, along the dog's own axes: to its left, behind it, and up. A deep chest, and no belly at all."""
    knobs = [ball((0, along, high), (0.018, 0.024, 0.018), bone, FUR, melt=0.012) for along, high, bone in ((-0.110, 0.640, "chest"), (-0.030, 0.622, "spine"), (0.050, 0.606, "spine"), (0.130, 0.594, "hips"), (0.205, 0.594, "hips"))]
    return [
        ball((0, -0.100, 0.505), (0.092, 0.180, 0.140), ("chest", "spine"), FUR),
        limb([(0, 0.000, 0.545), (0, 0.160, 0.540), (0, 0.290, 0.520)], [(0.070, 0.074), (0.046, 0.050), (0.066, 0.070)], ("chest", "spine", "hips"), FUR, melt=0.04),
        limb([(0, -0.190, 0.575), (0, -0.290, 0.625), (0, -0.400, 0.690)], [0.076, 0.062, 0.060], ("chest", "neck", "head"), FUR, melt=0.04),
        limb([(0, 0.330, 0.550), (0, 0.420, 0.580), (0, 0.520, 0.650), (0, 0.590, 0.770)], [0.030, 0.022, 0.020, 0.012], ("hips", "tail_1", "tail_2"), FUR),
        *legs(),
        *knobs,
    ]


def ragged(form: Form) -> Form:
    """A mark's form with a torn edge."""
    return form.but(distance=lambda points: form.distance(points) + 0.045 * (blotches(points, 0.022, 5) - 0.5))


def hide() -> list[Mark]:
    """A black saddle and rump, ribs that can be counted, sores, and dirt up to its hocks."""
    ribs = [limb([(0.13, along + 0.012, 0.600), (0.13, along, 0.525), (0.13, along - 0.024, 0.435)], [0.0055, 0.0085, 0.0055], "chest", INSIDE) for along in (-0.150, -0.105, -0.060, -0.015, 0.030)]
    saddle = on_side(ball((0.13, 0.000, 0.655), (0.10, 0.160, 0.085), "chest", FUR_DARK))
    rump = on_side(ball((0.13, 0.320, 0.560), (0.10, 0.075, 0.120), "hips", FUR_DARK))
    sores = [
        *(Mark(ragged(form), (FUR, FUR_DARK)) for form in (ball((0.10, -0.190, 0.470), (0.06, 0.046, 0.058), "chest", SORE), ball((0.10, 0.235, 0.430), (0.06, 0.034, 0.044), "hips", SORE))),
        *(Mark(ragged(form), (FUR, FUR_DARK)) for form in (ball((-0.10, 0.030, 0.610), (0.06, 0.052, 0.036), "chest", SORE), ball((-0.10, -0.215, 0.400), (0.06, 0.036, 0.050), "chest", SORE), ball((-0.10, 0.290, 0.500), (0.06, 0.044, 0.046), "hips", SORE))),
    ]
    feet = [limb([(0.09, along, 0.0), (0.09, along + rise, 0.115)], [0.075, 0.050], "forepaw_L", FUR_DARK) for along, rise in ((-0.24, 0.03), (0.26, 0.06))]
    toes = [line([(x, along, 0.062), (x, along - 0.045, 0.040), (x, along - 0.060, 0.010)], 0.009, "forepaw_L", -3, (FUR, CLAW)) for along in (-0.235, 0.268) for x in (0.075, 0.103)]
    return [
        patches(0.060, 0.28, 11, on=(FUR,), tone=-1),
        *(Mark(on_side(form), (FUR,), tone=-2) for form in ribs),
        Mark(ragged(saddle), (FUR,)),
        Mark(ragged(rump), (FUR,)),
        *sores,
        *both_marks(*(Mark(form, (FUR,), tone=-2) for form in feet), *toes),
    ]


def rope(stand: Stand) -> list[Form]:
    """Round its neck, knotted under the throat, and the end that it bit off."""
    middle, way = stand.at("neck") * 0.45 + stand.at("head") * 0.55, unit(stand.at("head") - stand.at("neck"))
    knot = middle + (0, -0.075, 0.020)
    return [
        hoop(middle, way, (0.070, 0.070), 0.026, 0.034, "neck", ROPE),
        ball(knot, (0.030, 0.028, 0.028), "neck", ROPE),
        limb([knot, knot + (0.010, -0.085, 0.012), knot + (0.004, -0.170, 0.004)], [0.017, 0.016, 0.022], "neck", ROPE),
    ]


def head(stand: Stand) -> Sculpted:
    """Along the head's own axes from its joint: to its left, up, and ahead."""
    ears = [
        # One up, with a bite out of its edge, and one that hangs down beside its eye.
        limb([(-0.056, 0.110, -0.010), (-0.086, 0.215, -0.030), (-0.100, 0.310, -0.050)], [(0.046, 0.024), (0.040, 0.020), (0.008, 0.008)], "ear_R", FUR_DARK),
        ball((-0.132, 0.215, -0.030), (0.030, 0.026, 0.060), "ear_R", FUR_DARK, cut=True),
        limb([(0.058, 0.112, -0.005), (0.108, 0.150, 0.010), (0.140, 0.090, 0.030), (0.142, 0.020, 0.040)], [(0.040, 0.024), (0.042, 0.020), (0.040, 0.018), (0.012, 0.012)], "ear_L", FUR_DARK),
    ]
    clay = [
        ball((0, 0.052, 0.030), (0.098, 0.092, 0.115), "head", FUR),
        limb([(0, 0.035, 0.100), (0, 0.006, 0.310)], [(0.064, 0.056), (0.040, 0.036)], "head", MUZZLE, melt=0.020),
        ball((0, 0.026, 0.342), (0.030, 0.026, 0.024), "head", INSIDE),
        limb([(0, -0.036, 0.050), (0, -0.056, 0.262)], [(0.050, 0.026), (0.029, 0.017)], "jaw", MUZZLE),
        limb([(0, -0.022, 0.080), (0, -0.038, 0.250)], [(0.040, 0.020), (0.022, 0.012)], "jaw", INSIDE),
        *both(
            ball((0.058, 0.005, 0.050), (0.040, 0.050, 0.060), "head", FUR, melt=0.02),
            limb([(0.018, 0.090, 0.112), (0.054, 0.100, 0.096), (0.086, 0.092, 0.056)], [0.014, 0.016, 0.008], "head", FUR, melt=0.01),
            limb([(0.030, 0.000, 0.285), (0.031, -0.045, 0.290)], [0.014, 0.005], "head", BONE),
        ),
        *ears,
    ]
    marks = [
        Mark(ball((0.070, 0.075, 0.095), (0.062, 0.066, 0.080), "head", FUR_DARK), (FUR, MUZZLE)),
        *(Mark(form, (FUR,), tone=-2) for form in both(ball((0.056, 0.074, 0.125), (0.040, 0.030, 0.050), "head", INSIDE))),
        Mark(ball((-0.070, 0.180, 0.000), (0.022, 0.066, 0.030), "ear_R", SORE), (FUR_DARK,), (0, 0, 1)),
        *both_marks(
            line([(0.014, 0.022, 0.358), (0.024, 0.016, 0.350)], 0.012, "head", -4),
            line([(0.050, -0.020, 0.110), (0.044, -0.028, 0.200), (0.034, -0.024, 0.290)], 0.010, "head", -4, (MUZZLE,)),
        ),
    ]
    return on_head(stand, clay, marks, Face((0.052, 0.074, 0.130), (0.032, 0.028), "#15100d", "#e9dcb4", "#a8702a"))


def shapes(stand: Stand) -> Sculpted:
    return standing(stand, body(), rope(stand), hide(), head(stand))


PIXELS = Pixels(shapes, COLOURS, GROWTHS, OnFourLegs)
