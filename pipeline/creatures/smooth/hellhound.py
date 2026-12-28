"""A hound of hell, starved to its ribs: mangy black fur, its hide torn off one flank with embers glowing between the ribs,
its muzzle bare to the bone, in a spiked collar with a broken chain."""
from collections.abc import Sequence
from dataclasses import replace
from typing import Any

import grim
import numpy as np
from figure import Figure, Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, placed, unit
from horns import horns_clay, horns_mesh
from irons import chain
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise
from rags import dyed, lit
from skeleton import Skeleton

from stances import HELLHOUND, HOUND_HEAD

SIZE = HELLHOUND.size
"""How large it is beside the dog whose bones it has."""
MESH = "fighter"

PELT, PELT_WARM, PELT_WORN = rgb("#1f1a19"), rgb("#3a2a23"), rgb("#5d4a3c")
HIDE, SCAB = rgb("#4a2a24"), rgb("#2a1210")
RAW, RAW_DARK = rgb("#7a2417"), rgb("#2c0b09")
EMBER, EMBER_HOT = rgb("#ff4a10"), rgb("#ffbf52")
SOCKET = np.array((0.0350, -0.4200, 0.7560), np.float32)
"""Its left eye, on the dog's head."""
FLANK = np.array((-0.085, -0.045, 0.530), np.float32)
"""The middle of where its hide is torn off, on its right."""


# Paint


def torn_open(at: np.ndarray) -> np.ndarray:
    """How much of the hide is gone at each place, 0 to 1: a great wound on its right flank, a smaller one on its left haunch."""
    ragged = 0.55 * (cloudy(at, 0.040, 71) - 0.5) + 0.25 * (cloudy(at, 0.014, 72) - 0.5)
    flank = np.linalg.norm((at - FLANK) / (0.075, 0.150, 0.095), axis=-1)
    haunch = np.linalg.norm((at - (0.085, 0.265, 0.450)) / (0.060, 0.060, 0.075), axis=-1)
    return rise(np.minimum(flank, haunch) + ragged, 1.04, 0.92)


def coat(spots: Spots) -> Coat:
    """Matted fur with bald, scabbed patches of mange, and what the wounds lay bare."""
    at = spots.at
    fine, locks = strands(at, spots.grain, 0.0030, 0.030), strands(at, spots.grain, 0.0100, 0.070, 3)
    colour = mix(mix(PELT, PELT_WARM, rise(cloudy(at, 0.090, 73), 0.42, 0.70)), PELT_WORN, 0.75 * rise(fine * 0.6 + locks * 0.4, 0.56, 0.86))
    bald = rise(cloudy(at, 0.055, 74), 0.58, 0.66) * rise(at[:, 1], -0.36, -0.30)
    scabs = rise(blotches(at, 0.007, 75), 0.55, 0.80)
    colour = mix(colour, mix(HIDE, SCAB, scabs), 0.85 * bald)
    dirty = rise(at[:, 2] + 0.08 * (cloudy(at, 0.04, 76) - 0.5), 0.20, 0.03)
    colour = mix(colour, grim.EARTH * 0.6, 0.6 * dirty)
    raw = torn_open(at)
    edge = rise(np.abs(raw - 0.5), 0.5, 0.2)
    fibres = strands(at, spots.grain, 0.0050, 0.060, 77)
    colour = mix(colour, mix(RAW_DARK, RAW, fibres), 0.95 * raw)
    colour = mix(colour, SCAB * 0.6, 0.7 * edge)
    lines = np.abs(cloudy(at, 0.070, 78) - 0.5)
    glowing = rise(lines, 0.030, 0.008) * raw * rise(raw, 0.7, 1.0)
    colour = mix(colour, mix(EMBER, EMBER_HOT, rise(lines, 0.010, 0.001)), glowing)
    shag = (1 - raw) * (1 - bald)
    return Coat(colour * (0.72 + 0.38 * fine + 0.10 * locks)[:, None], 0.86 - 0.40 * raw, 0, shag * (0.0010 * fine + 0.0030 * locks) + 0.0014 * bald * scabs + 0.0016 * raw * fibres - 0.0030 * edge * raw, 0.75 * glowing)


def face(spots: Spots) -> Coat:
    """Fur back from the eyes, and in front of them nothing but raw flesh drying on the bone."""
    at = spots.at
    own = coat(spots)
    bare = rise(-at[:, 1] + 0.055 * (cloudy(at, 0.024, 79) - 0.5) + 0.25 * np.maximum(0.72 - at[:, 2], 0), 0.436, 0.452)
    bone = grim.bone(spots)
    dried = rise(cloudy(at, 0.022, 80), 0.44, 0.58)
    fibres = strands(at, spots.grain, 0.0036, 0.030, 81)
    flesh = mix(RAW_DARK, RAW, fibres)
    under = mix(bone.colour * 0.74, flesh, 0.85 * dried)
    rim = rise(np.abs(bare - 0.5), 0.5, 0.1)
    return Coat(mix(mix(own.colour, under, bare), SCAB * 0.7, 0.6 * rim), own.rough + bare * (0.55 - own.rough), 0, own.relief * (1 - bare) + bare * (0.0008 * fibres * dried + bone.relief), 0.0)


def ember(spots: Spots) -> Coat:
    return Coat(mix(EMBER, EMBER_HOT, rise(cloudy(spots.at, 0.008, 5), 0.40, 0.65)), 1.0, 0, 0, 1.0)


def gullet(spots: Spots) -> Coat:
    """Its mouth, lit from down the throat."""
    deep = rise(spots.at[:, 1], -0.505, -0.420)
    return Coat(mix(rgb("#2a0a08"), EMBER, 0.75 * deep), 0.45, 0, 0, 0.55 * deep)


def tooth(spots: Spots) -> Coat:
    return Coat(mix(rgb("#cdb685"), rgb("#6e4a26"), rise(cloudy(spots.at, 0.009, 60), 0.42, 0.72)), 0.36)


def claw(spots: Spots) -> Coat:
    return Coat(mix(rgb("#4b3f33"), rgb("#16110f"), cloudy(spots.at, 0.010, 61)), 0.40)


def rib(spots: Spots) -> Coat:
    """Bone with the flesh still drying on its lower half."""
    bone = grim.bone(spots)
    wet = rise(cloudy(spots.at, 0.030, 82) + 1.2 * (0.52 - spots.at[:, 2]), 0.48, 0.62)
    return replace(bone, colour=mix(bone.colour * 0.80, RAW, 0.80 * wet))


def bone_spike(spots: Spots) -> Coat:
    bone = grim.bone(spots)
    return replace(bone, colour=bone.colour * 0.80)


def at_size(paint: Paint) -> Paint:
    """A paint that knows its places by the dog's own size."""

    def sized(spots: Spots) -> Coat:
        found = paint(Spots(spots.at / SIZE, spots.out, spots.grain))
        return replace(found, relief=found.relief * SIZE)

    return sized


# Its body, on the dog's bones and in the dog's size


def trunk() -> list[Form]:
    back: dict[str, Any] = {"grain": (0, 1, -0.25)}
    spine = [(0, -0.150, 0.590), (0, 0.020, 0.565), (0, 0.170, 0.552), (0, 0.300, 0.540)]
    ribs = []
    for number in range(8):
        root = -0.215 + 0.041 * number
        deep = float(np.interp(number, (0, 3, 7), (0.355, 0.372, 0.440)))
        wide = float(np.interp(number, (0, 3, 7), (0.076, 0.096, 0.070)))
        ribs.append(limb([(0.022, root, 0.640 - 0.008 * number), (0.80 * wide, root + 0.012, 0.600 - 0.008 * number), (wide, root + 0.004, 0.515), (0.82 * wide, root - 0.020, 0.425), (0.36 * wide, root - 0.040, deep)], [0.0060, 0.0100, 0.0110, 0.0100, 0.0060], ("chest", "spine"), "coat", melt=0.009, **back))
    return [
        ball((0, -0.095, 0.505), (0.090, 0.205, 0.142), ("chest", "spine"), "coat", facing((0, 1, 0.16)), **back),
        limb(spine, [(0.074, 0.088), (0.064, 0.066), (0.045, 0.050), (0.056, 0.060)], ("chest", "spine", "hips"), "coat", melt=0.050, **back),
        ball((0, -0.165, 0.645), (0.046, 0.100, 0.050), "chest", "coat", facing((0, 1, -0.15)), melt=0.045, **back),
        ball((0, -0.262, 0.500), (0.058, 0.070, 0.090), "chest", "coat", melt=0.045, grain=(0, 0.4, -1)),
        ball((0, 0.285, 0.515), (0.066, 0.080, 0.070), "hips", "coat", melt=0.045, grain=(0, 0.6, -0.6)),
        # The knobs of its spine, standing up along the back.
        *[ball((0, along, float(np.interp(along, (-0.24, -0.15, 0.02, 0.17, 0.30), (0.690, 0.692, 0.634, 0.604, 0.602)))), (0.013, 0.015, 0.015), ("chest", "spine", "hips"), "coat", melt=0.012, **back) for along in np.arange(-0.10, 0.32, 0.045)],
        *both(
            *ribs,
            ball((0.046, 0.232, 0.572), (0.024, 0.036, 0.026), "hips", "coat", facing((0.3, 1, -0.3)), melt=0.018, **back),
            limb([(0.036, -0.120, 0.660), (0.070, -0.170, 0.590), (0.080, -0.215, 0.490)], [(0.034, 0.016), (0.030, 0.016), (0.022, 0.018)], "chest", "coat", wide=(0, 1, 0), melt=0.018, grain=(0, 0.5, -1)),
        ),
        limb([(0, -0.200, 0.600), (0, -0.280, 0.625), (0, -0.385, 0.665)], [(0.068, 0.092), (0.054, 0.074), (0.046, 0.056)], ("chest", "neck", "head"), "coat", melt=0.045, grain=(0, 0.6, -0.8)),
        limb([(0, 0.330, 0.550), (0, 0.410, 0.570), (0, 0.500, 0.608), (0, 0.590, 0.640), (0, 0.700, 0.700)], [0.031, 0.023, 0.019, 0.013, 0.004], ("hips", "tail_1", "tail_2"), "coat", melt=0.030, grain=(0, 1, 0.6)),
        *flayed(),
    ]


def flayed() -> list[Form]:
    """The hole in its flank and the ribs that show in it."""
    hole = ball(FLANK + (-0.004, 0, 0), (0.022, 0.092, 0.060), ("chest", "spine"), "coat", facing((0, 1, 0.1), (-0.20, 0, 1)), melt=0.006, cut=True, grain=(0, 1, -0.25))
    ribs = []
    for number in range(4):
        along = float(FLANK[1]) - 0.066 + 0.043 * number
        ribs.append(limb([(-0.066, along + 0.010, 0.602), (-0.090, along + 0.006, 0.560), (-0.094, along - 0.002, 0.515), (-0.082, along - 0.014, 0.462)], [(0.0070, 0.0095), (0.0070, 0.0100), (0.0070, 0.0100), (0.0060, 0.0085)], ("chest", "spine"), "rib", wide=(0, 1, 0), melt=0.004, grain=(0, 0, -1)))
    return [hole, *ribs]


def lock(root: Sequence[float], way: Sequence[float], long: float, thick: float, bones: str | tuple[str, ...]) -> Form:
    """A matted lock of fur that stands off the body and ends in a point."""
    start, ahead = np.array(root, np.float32), unit(way)
    return limb([start, start + 0.45 * long * ahead + (0, 0, 0.10 * long), start + long * ahead], [(thick, thick * 0.75), (thick * 0.72, thick * 0.55), (0.0016, 0.0016)], bones, "coat", melt=0.016, grain=ahead)


def mane() -> list[Form]:
    """Locks along its nape and shoulders, down its breast, at its elbows, its haunches and under its tail."""
    found = [lock((0, along, high), (0, 0.80, 0.50), long, 0.022, ("neck", "chest")) for along, high, long in ((-0.370, 0.700, 0.080), (-0.330, 0.692, 0.090), (-0.285, 0.690, 0.095), (-0.240, 0.690, 0.095), (-0.195, 0.692, 0.090))]
    found += both(
        *[lock((0.040, along, high), (0.45, 0.80, 0.10), 0.080, 0.021, ("neck", "chest")) for along, high in ((-0.365, 0.655), (-0.300, 0.640), (-0.225, 0.640))],
        *[lock((0.030, along, high), (0.20, 0.10, -1), 0.070, 0.020, ("neck", "chest")) for along, high in ((-0.330, 0.560), (-0.300, 0.480), (-0.250, 0.420))],
        lock((0.088, -0.125, 0.285), (0.10, 0.90, -0.35), 0.055, 0.015, "foreleg_low_L"),
        lock((0.084, 0.330, 0.430), (0.20, 0.90, -0.50), 0.070, 0.022, "thigh_L"),
        lock((0.086, 0.300, 0.350), (0.15, 0.90, -0.60), 0.065, 0.020, "thigh_L"),
        lock((0.090, 0.330, 0.200), (0.05, 0.95, 0.05), 0.045, 0.013, "shin_L"),
    )
    found += [lock((0, along, high), (0, 1, -0.55), long, 0.019, ("tail_1", "tail_2")) for along, high, long in ((0.400, 0.560, 0.080), (0.455, 0.578, 0.125), (0.520, 0.600, 0.095), (0.590, 0.630, 0.120))]
    return found


def legs() -> list[Form]:
    down: dict[str, Any] = {"grain": (0, 0, -1)}
    fore = [
        ball((0.074, -0.180, 0.500), (0.034, 0.060, 0.112), "chest", "coat", facing((0, 1, 0.35)), melt=0.035, **down),
        limb([(0.083, -0.185, 0.440), (0.088, -0.165, 0.350), (0.088, -0.142, 0.265)], [(0.035, 0.052), (0.028, 0.039), (0.022, 0.027)], ("foreleg_up_L",), "coat", melt=0.040, **down),
        limb([(0.088, -0.140, 0.270), (0.088, -0.165, 0.190), (0.088, -0.197, 0.098), (0.088, -0.208, 0.060)], [(0.023, 0.028), (0.0175, 0.021), (0.0175, 0.0190), (0.0220, 0.0230)], ("foreleg_low_L",), "coat", melt=0.018, **down),
        ball((0.088, -0.118, 0.280), (0.015, 0.018, 0.022), "foreleg_low_L", "coat", melt=0.014, **down),
    ]
    hind = [
        ball((0.064, 0.262, 0.440), (0.042, 0.084, 0.115), ("hips", "thigh_L"), "coat", facing((0, 1, 0.45)), melt=0.040, **down),
        limb([(0.080, 0.265, 0.440), (0.090, 0.225, 0.350), (0.090, 0.203, 0.292)], [(0.036, 0.066), (0.030, 0.044), (0.024, 0.031)], ("thigh_L",), "coat", melt=0.035, **down),
        limb([(0.090, 0.203, 0.292), (0.090, 0.268, 0.228), (0.090, 0.340, 0.158)], [(0.024, 0.033), (0.019, 0.027), (0.0135, 0.0170)], ("shin_L",), "coat", melt=0.022, grain=(0, 0.7, -0.7)),
        limb([(0.090, 0.354, 0.168), (0.090, 0.330, 0.105), (0.090, 0.300, 0.045)], [(0.0145, 0.0200), (0.0145, 0.0160), (0.0190, 0.0200)], ("foot_L",), "coat", melt=0.012, **down),
    ]
    return both(*fore, *hind, *paw(-0.232, "forepaw_L"), *paw(0.270, "foot_L"))


TOES = [(-0.025, 0.008), (-0.009, -0.008), (0.009, -0.008), (0.025, 0.008)]


def paw(ahead: float, bone: str) -> list[Form]:
    pad = ball((0.089, ahead + 0.010, 0.030), (0.030, 0.038, 0.026), bone, "coat", melt=0.014, grain=(0, -1, -0.4))
    return [pad, *[ball((0.089 + side, ahead - 0.034 + back, 0.020), (0.0112, 0.0270, 0.0185), bone, "coat", melt=0.004, grain=(0, -1, -0.4)) for side, back in TOES]]


def claws() -> tuple[list, list[float], list[str]]:
    lines, bones = [], []
    for ahead, bone in ((-0.232, "forepaw"), (0.270, "foot")):
        for side, name in ((1, "L"), (-1, "R")):
            for across, back in TOES:
                at = np.array((side * (0.089 + across), ahead - 0.054 + back, 0.024))
                lines.append([at, at + (0, -0.018, 0.002), at + (0, -0.033, -0.022)])
                bones.append(f"{bone}_{name}")
    return lines, [0.0078] * len(lines), bones


# Its head, where the dog's is


def head() -> list[Form]:
    back: dict[str, Any] = {"grain": (0, 1, 0.1)}
    return [
        ball((0, -0.360, 0.752), (0.057, 0.080, 0.052), "head", "face", facing((0, 1, 0.12)), melt=0.030, **back),
        limb([(0, -0.415, 0.740), (0, -0.485, 0.722), (0, -0.556, 0.712)], [(0.0430, 0.0360), (0.0320, 0.0270), (0.0265, 0.0210)], "head", "face", melt=0.022, **back),
        *both(
            ball((0.039, -0.365, 0.716), (0.026, 0.048, 0.035), "head", "face", melt=0.018, **back),
            limb([(0.006, -0.452, 0.768), (0.033, -0.436, 0.783), (0.055, -0.396, 0.788)], [0.0095, 0.0120, 0.0075], "head", "face", melt=0.010, **back),
            limb([(0.026, -0.500, 0.708), (0.046, -0.440, 0.722), (0.056, -0.390, 0.730)], [0.0070, 0.0095, 0.0080], "head", "face", melt=0.010, **back),
            ball(SOCKET + (0.004, -0.010, 0), (0.0155, 0.0200, 0.0110), "head", "socket", facing((0.55, -1, 0), (-0.3, 0, 1)), melt=0.003, cut=True),
            ball((0.0085, -0.578, 0.720), (0.0060, 0.0180, 0.0095), "head", "socket", facing((0, 1, 0.3), (0.35, 0, 1)), melt=0.002, cut=True),
            # Wrinkles of a snarl up its muzzle.
            *[limb([(0.010, along, 0.742 - 0.2 * (-0.47 - along)), (0.024, along + 0.006, 0.733 - 0.2 * (-0.47 - along)), (0.031, along + 0.016, 0.716)], [0.0016, 0.0026, 0.0012], "head", "face", melt=0.006, cut=True) for along in (-0.535, -0.512, -0.489)],
        ),
        limb([(0, -0.390, 0.690), (0, -0.552, 0.690)], [(0.026, 0.008), (0.018, 0.006)], "head", "gullet", cut=True),
        *ears(),
    ]


def ears() -> list[Form]:
    """Long and pricked, well above its back, the right one torn."""
    outer = limb([(0.034, -0.338, 0.785), (0.052, -0.326, 0.835), (0.066, -0.332, 0.885), (0.073, -0.352, 0.925)], [(0.030, 0.014), (0.029, 0.011), (0.019, 0.008), (0.003, 0.003)], "ear_L", "coat", wide=(1, 0.35, -0.4), melt=0.014, grain=(0.2, 0.1, 1))
    hollow = limb([(0.042, -0.354, 0.800), (0.056, -0.344, 0.840), (0.066, -0.348, 0.880)], [(0.013, 0.009), (0.016, 0.009), (0.007, 0.005)], "ear_L", "sore", wide=(1, 0.35, -0.4), melt=0.006, cut=True)
    bites = [ball((-0.090, -0.335, 0.862), (0.017, 0.030, 0.014), "ear_R", "coat", cut=True), ball((-0.040, -0.335, 0.905), (0.016, 0.030, 0.016), "ear_R", "coat", cut=True)]
    return [*both(outer, hollow), *bites]




def jaw() -> list[Form]:
    return [
        *both(limb([(0.040, -0.375, 0.706), (0.034, -0.430, 0.686), (0.020, -0.510, 0.668), (0.006, -0.550, 0.662)], [(0.0090, 0.0170), (0.0090, 0.0150), (0.0090, 0.0115), (0.0100, 0.0100)], "jaw", "face", wide=(1, 0, 0), melt=0.010, grain=(0, 1, 0.1))),
        limb([(0, -0.380, 0.692), (0, -0.470, 0.672), (0, -0.530, 0.662)], [(0.0300, 0.0070), (0.0200, 0.0060), (0.0120, 0.0060)], "jaw", "gullet", melt=0.004),
        limb([(0, -0.400, 0.700), (0, -0.470, 0.690), (0, -0.530, 0.676), (0.006, -0.560, 0.660)], [(0.0130, 0.0050), (0.0140, 0.0048), (0.0120, 0.0044), (0.0060, 0.0036)], "jaw", "gullet"),
    ]


def teeth() -> tuple[list, list[float], list[str]]:
    """Four long fangs and a row of jagged ones on each side, above and below."""
    lines, thick, bones = [], [], []
    for side in (1, -1):
        for name, way, fang, row in (("head", -1, (0.0190, -0.540, 0.702, 0.036), (0.0225, -0.520, 0.700)), ("jaw", 1, (0.0145, -0.530, 0.668, 0.031), (0.0210, -0.508, 0.674))):
            across, along, high, long = fang
            lines.append([(side * across, along, high), (side * (across + 0.002), along - 0.006, high + way * long * 0.5), (side * across, along + 0.002, high + way * long)])
            thick.append(0.0058)
            bones.append(name)
            for step in range(6):
                at = np.array((side * (row[0] + 0.0022 * step), row[1] + 0.0165 * step, row[2] + (0.0030 * step if way > 0 else 0.0)))
                lines.append([at, at + (0, 0.001, way * (0.0165 - 0.0045 * (step % 2)))])
                thick.append(0.0058)
                bones.append(name)
        for name, way, along, high in (("head", -1, -0.566, 0.700), ("jaw", 1, -0.556, 0.664)):
            at = np.array((side * 0.0070, along, high))
            lines.append([at, at + (0, -0.002, way * 0.0130)])
            thick.append(0.0042)
            bones.append(name)
    return lines, thick, bones


def spikes() -> tuple[list, list[float], list[str]]:
    """Its spine, broken through the hide between the shoulders and the loins."""
    lines, thick, bones = [], [], []
    for along, high, long, bone in ((-0.150, 0.690, 0.060, "chest"), (-0.095, 0.672, 0.066, "chest"), (-0.040, 0.650, 0.062, "chest"), (0.015, 0.632, 0.056, "spine"), (0.070, 0.622, 0.050, "spine"), (0.125, 0.610, 0.044, "spine"), (0.180, 0.604, 0.038, "hips")):
        root = np.array((0, along, high - 0.012))
        lines.append([root, root + (0, 0.30 * long, 0.62 * long), root + (0, 0.85 * long, long)])
        thick.append(0.0105)
        bones.append(bone)
    return lines, thick, bones


COLLAR_AT, COLLAR_WAY, COLLAR = np.array((0, -0.305, 0.636)), unit((0, -0.92, 0.40)), (0.0640, 0.0790)


def studs() -> tuple[list, list[float], list[str]]:
    """The collar's own spikes, all round."""
    turn = facing(COLLAR_WAY)
    lines = []
    for angle in np.arange(9) / 9 * 2 * np.pi:
        way = turn[:, 0] * np.sin(angle) * COLLAR[0] + turn[:, 2] * np.cos(angle) * COLLAR[1]
        lines.append([COLLAR_AT + way, COLLAR_AT + way + 0.019 * unit(way), COLLAR_AT + way + 0.038 * unit(way)])
    return lines, [0.0095] * len(lines), ["neck"] * len(lines)


def cones(found: tuple[list, list[float], list[str]], paint: str, sides: int, rings: int) -> Piece:
    lines, thick, bones = found
    grown = [[np.array(place) * SIZE for place in line] for line in lines]
    sizes = [each * SIZE for each in thick]
    return Piece(horns_clay(grown, sizes, bones, paint), MESH, ready=horns_mesh(grown, sizes, sides=sides, rings=rings))


def figure(skeleton: Skeleton) -> Figure:
    carried = np.array((HOUND_HEAD[0], -HOUND_HEAD[2], HOUND_HEAD[1]), np.float32)

    def on_neck(found: tuple[list, list[float], list[str]]) -> tuple[list, list[float], list[str]]:
        lines, thick, bones = found
        return [[np.array(place) + carried for place in line] for line in lines], thick, bones

    def clay(forms: list[Form], at: np.ndarray | None = None) -> Clay:
        return Clay([placed(form, (0, 0, 0) if at is None else at * SIZE, SIZE) for form in forms])

    body = Clay([*clay([*trunk(), *legs(), *mane()]).forms, *clay(head(), carried).forms])
    collar = hoop(COLLAR_AT, COLLAR_WAY, COLLAR, 0.0095, 0.0300, "neck", "iron")
    hung = np.array((0.004, -0.340, 0.560))
    pieces = [
        Piece(body, MESH, 0.0042, 6000),
        Piece(clay(jaw(), carried), MESH, 0.0030, 460),
        Piece(clay(both(ball(SOCKET, 0.0110, "head", "ember")), carried), MESH, 0.0026, 60),
        cones(on_neck(teeth()), "tooth", 4, 1),
        cones(claws(), "claw", 4, 2),
        cones(spikes(), "spike", 5, 2),
        Piece(clay([collar]), MESH, 0.0040, 120),
        cones(studs(), "iron", 4, 1),
        chain([hung * SIZE, (hung + (0.004, -0.004, -0.060)) * SIZE, (hung + (0.012, 0.004, -0.150)) * SIZE], 0.046, MESH, ("neck",)),
    ]
    eye = SOCKET + (0, -0.004, 0)
    paints = {
        "coat": coat, "face": on_head(lit(face, eye, 0.013, 0.030, EMBER, 0.45), carried), "socket": on_head(lit(grim.hollow, eye, 0.010, 0.024, EMBER, 0.7), carried), "gullet": on_head(gullet, carried),
        "rib": rib, "sore": lambda spots: Coat(mix(RAW_DARK, HIDE, cloudy(spots.at, 0.020, 7)), 0.7), "ember": ember, "tooth": tooth, "claw": claw, "spike": bone_spike, "iron": dyed(grim.iron, (0.66, 0.58, 0.56)),
    }
    muzzle = (np.array((0, -0.470, 0.720)) + carried) * SIZE
    return Figure(pieces, {name: at_size(paint) for name, paint in paints.items()}, side=1280, attention=lambda points: 1 + 1.3 * rise(np.linalg.norm((points - muzzle) / (0.12, 0.20, 0.12), axis=-1), 1.25, 0.8) + 0.4 * rise(points[:, 2], 0.10, 0.05), size=0.8)


def on_head(paint: Paint, carried: np.ndarray) -> Paint:
    """A paint that knows its places by where the dog's head is."""
    return lambda spots: paint(Spots(spots.at - carried, spots.out, spots.grain))
