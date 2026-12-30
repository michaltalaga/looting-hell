"""A demon of the flaying pits: skin charred black over raw red flesh, embers in its cracks, a goat's legs, great horns, one
of them broken, and a loincloth of what it has skinned."""
from collections.abc import Callable
from dataclasses import replace
from typing import Any

import grim
import numpy as np
from beasts import HORN, bare_skull, fur, horned, ringed
from body import arm, hand, hand_axes, neck
from build import FINGERS, SHAPES, Build, Shape
from cloth import Skirt
from figure import Figure, Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, placed, shaped, trimmed, unit
from horns import horns_clay, horns_mesh
from irons import chain
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise
from rags import Slit, dyed, lit, rags
from skeleton import Skeleton

from rig import for_blender
from stances import FLAYER, FLAYER_TAIL

SIZE = FLAYER.size
"""How large it is beside a man."""
MESH = "fighter"

CHAR, CHAR_WARM, RAW, RAW_DARK = rgb("#1d1515"), rgb("#43201a"), rgb("#6e2217"), rgb("#2c0c0a")
EMBER, EMBER_HOT = rgb("#ff4a10"), rgb("#ffbf52")
PELT = (0.34, 0.27, 0.24)
"""What its fur's colour is multiplied by."""
SKINNED = (0.41, 0.30, 0.22)
"""The same of the skins it wears."""


def shape() -> Shape:
    """A man's trunk made as large as the demon's, broad in the chest, its belly sunken."""
    broad = [(0.90, 1.02), (1.03, 1.00), (1.10, 0.98), (1.16, 1.02), (1.24, 1.16), (1.32, 1.24), (1.40, 1.30), (1.49, 1.30)]
    heights, girths = np.array(broad).T
    rings = tuple((high * SIZE, wide * SIZE * girth, (back - 0.020 * rise(np.array(high), 1.10, 1.30)) * SIZE, deep * SIZE * (0.4 + 0.6 * girth) * (1 - 0.16 * rise(np.array(high), 1.00, 1.09) * rise(np.array(high), 1.24, 1.15))) for high, wide, back, deep in SHAPES["man"].trunk for girth in [float(np.interp(high, heights, girths))])
    return replace(SHAPES["man"], trunk=rings, limbs=1.50, shoulder=0.074, chest=0.030, neck=(0.078, 0.082), head=1.30)


# Paint


def charred(spots: Spots) -> Coat:
    """Skin burnt black where it stands out, raw red flesh where it has split, embers deep in the cracks."""
    at = spots.at
    high = at[:, 2] / SIZE
    out = np.abs(at[:, 0]) / SIZE
    ahead = -at[:, 1]
    # Raw in torn patches over the ribs and the belly, burnt on the back, the shoulders and down the arms.
    raw = rise(spots.out[:, 1], 0.35, -0.45) * rise(out, 0.21, 0.13) * rise(high, 0.92, 1.02) * rise(high, 1.36, 1.26) * (ahead > -0.05)
    raw = np.clip(raw * 0.75 + 1.9 * (cloudy(at, 0.075, 51) - 0.52), 0, 1) * rise(out, 0.42, 0.24)
    fibres = strands(at, spots.grain, 0.0065, 0.110, 52)
    colour = mix(mix(CHAR, CHAR_WARM, rise(cloudy(at, 0.080, 53), 0.36, 0.66)), CHAR * 0.8, rise(blotches(at, 0.010, 54), 0.60, 0.90))
    colour = mix(colour, mix(RAW_DARK, RAW, 0.15 + 0.85 * fibres), 0.92 * rise(raw, 0.34, 0.52))
    lines = np.abs(cloudy(at, 0.105, 55) + 0.10 * (cloudy(at, 0.020, 58) - 0.5) - 0.5)
    cracked = rise(cloudy(at, 0.200, 56), 0.46, 0.56) * rise(high, 1.05, 1.20) * (1 - 0.8 * rise(raw, 0.3, 0.6))
    crack, heart = rise(lines, 0.050, 0.026) * cracked, rise(lines, 0.026, 0.008) * cracked
    colour = mix(colour, RAW_DARK * 0.6, 0.9 * crack)
    colour = mix(colour, mix(EMBER, EMBER_HOT, rise(lines, 0.009, 0.001)), heart)
    scales = blotches(at, 0.016, 57)
    return Coat(colour * (0.78 + 0.34 * scales)[:, None], 0.95 - 0.38 * raw, 0, 0.0026 * scales + 0.0018 * fibres * raw - 0.0040 * crack, 0.80 * heart)


def pelt(spots: Spots) -> Coat:
    coat = dyed(fur, PELT)(spots)
    muddy = rise(spots.at[:, 2] + 0.16 * (cloudy(spots.at, 0.05, 58) - 0.5), 0.36, 0.06)
    return replace(coat, colour=mix(coat.colour, grim.EARTH * 0.55, 0.7 * muddy))


def hoof(spots: Spots) -> Coat:
    rings = 0.5 + 0.5 * np.sin(spots.at[:, 2] * 2 * np.pi / 0.014 + 3 * cloudy(spots.at, 0.05, 59))
    return Coat(rgb("#2a221d") * (0.7 + 0.5 * rings)[:, None], 0.42, 0, 0.0010 * rings)


def tooth(spots: Spots) -> Coat:
    return Coat(mix(rgb("#cdb685"), rgb("#6e4a26"), rise(cloudy(spots.at, 0.012, 60), 0.40, 0.70)), 0.36)


def ember(spots: Spots) -> Coat:
    return Coat(mix(EMBER, EMBER_HOT, rise(cloudy(spots.at, 0.009, 5), 0.40, 0.65)), 1.0, 0, 0, 1.0)


def spine_horn(spots: Spots) -> Coat:
    coat = horned(spots)
    return replace(coat, colour=coat.colour * 0.85)


# Its head, about the middle of its skull, as large as a large man's

SOCKET = np.array((0.0350, -0.0840, 0.0180), np.float32)


def skull() -> list[Form]:
    skin = "charred"
    return [
        ball((0, 0.020, 0.030), (0.0700, 0.0920, 0.0680), "head", skin),
        limb([(0, -0.045, 0.004), (0, -0.088, -0.010), (0, -0.116, -0.022)], [(0.0520, 0.0420), (0.0420, 0.0300), (0.0300, 0.0190)], "head", skin, melt=0.024),
        *both(
            limb([(0.000, -0.0930, 0.0300), (0.040, -0.0920, 0.0450), (0.0720, -0.0560, 0.0560)], [0.0150, 0.0170, 0.0110], "head", skin, melt=0.012),
            limb([(0.0300, -0.0960, -0.0140), (0.0620, -0.0680, -0.0050), (0.0760, -0.0140, 0.0080)], [0.0110, 0.0140, 0.0090], "head", skin, melt=0.012),
            ball(SOCKET + (0, -0.012, 0), (0.0215, 0.0300, 0.0125), "head", "socket", facing((-0.20, 1, 0), (-0.38, 0, 1)), melt=0.004, cut=True),
            limb([(0.0640, 0.0060, -0.0120), (0.0580, -0.0220, -0.0660), (0.0300, -0.0800, -0.0980), (0, -0.1000, -0.1040)], [(0.0120, 0.0160), (0.0130, 0.0170), (0.0130, 0.0140), (0.0150, 0.0140)], "head", skin, wide=(1, 0.3, 0), melt=0.010),
            limb([(0.066, 0.012, 0.012), (0.108, 0.034, 0.030), (0.152, 0.058, 0.062)], [(0.0200, 0.0090), (0.0190, 0.0062), (0.0025, 0.0025)], "head", skin, wide=(0.1, 0.5, 0.85), melt=0.012),
            ball((0.0085, -0.1270, -0.0070), (0.0052, 0.0180, 0.0115), "head", "socket", facing((0, 1, 0.2), (0.45, 0, 1)), melt=0.002, cut=True),
            # Furrows drawn up from the torn lips.
            limb([(0.018, -0.116, -0.022), (0.030, -0.104, -0.004), (0.050, -0.084, 0.004)], [0.0018, 0.0030, 0.0012], "head", skin, melt=0.006, cut=True),
        ),
        ball((0, -0.045, -0.086), (0.0440, 0.0560, 0.0110), "head", "gullet", melt=0.004),
        ball((0, -0.020, -0.050), (0.0400, 0.0400, 0.0300), "head", "gullet"),
        limb([(0, -0.100, 0.052), (0, -0.090, 0.082), (0, -0.040, 0.104)], [0.0060, 0.0090, 0.0060], "head", skin, melt=0.014),
    ]


def jaws() -> tuple[list, list[float]]:
    """Its teeth: long needles set apart, four of them fangs."""
    lines, thick = [], []
    for high, way, wide, back, ahead, long in ((-0.030, -1, 0.0400, -0.048, 0.064, 0.026), (-0.092, 1, 0.0330, -0.040, 0.056, 0.023)):
        for number, turn in enumerate(np.linspace(-1.28, 1.28, 13 if way < 0 else 12)):
            fang = 1.65 if 0.40 < abs(turn) < 0.62 else 1.0 - 0.30 * abs(turn) + 0.12 * np.sin(number * 2.4)
            root = np.array((wide * np.sin(turn), back - ahead * np.cos(turn), high))
            tip = root + way * np.array((0, 0, 1.0)) * long * fang + (0.004 * np.sin(turn), -0.004 * np.cos(turn), 0)
            lines.append([root, (root + tip) / 2 + (0.003 * np.sin(turn), -0.004 * np.cos(turn), 0), tip])
            thick.append(0.0058 * (1.25 if fang > 1.5 else 1.0))
    return lines, thick


GREAT_HORN = [(0.044, -0.020, 0.074), (0.088, -0.004, 0.136), (0.152, 0.018, 0.176), (0.214, -0.014, 0.216), (0.232, -0.084, 0.268), (0.212, -0.140, 0.322)]
SMALL_HORN = [(0.064, 0.022, 0.056), (0.104, 0.056, 0.080), (0.134, 0.074, 0.126), (0.140, 0.072, 0.168)]


def horns() -> list[Form]:
    """Two great ones, the right one snapped off, and two small ones behind them."""
    foot = np.array(GREAT_HORN[0], np.float32)
    whole = ringed(limb(GREAT_HORN, [0.0310, 0.0285, 0.0245, 0.0190, 0.0110, 0.0016], "head", HORN, rounds=6), foot, 0.021, 0.0022)
    other = both(whole)[1]
    broken = shaped(trimmed(other, (-0.196, -0.002, 0.204), (-0.80, -0.35, 0.50)), lambda points: 0.0035 * (cloudy(points, 0.012, 61) - 0.5) * rise(points[:, 0], -0.150, -0.185), 0.003)
    band = hoop((-0.128, 0.011, 0.164), (-0.85, 0.28, 0.45), (0.0290, 0.0290), 0.0075, 0.0170, "head", "iron")
    return [whole, broken, band, *both(limb(SMALL_HORN, [0.0170, 0.0150, 0.0100, 0.0012], "head", HORN, rounds=5))]


# Its body


def trunk(build: Build) -> list[Form]:
    """A broad chest over a sunken belly, its ribs standing out under the skin, some of them laid bare on the left."""
    shape = build.shape
    shoulder, collar = build.at("upperarm_l"), build.at("clavicle_l")
    chest = float(build.between("spine_03", "neck_01", 0.46)[2])
    wide, back, deep = build.ring(chest)
    skin, upper = "charred", ("spine_03",)

    def round_it(high: float, turn: float, out: float = 0.0) -> np.ndarray:
        """A place on the trunk at a height, this far round from the front in degrees, moved outward."""
        half, middle, depth = build.ring(high)
        way = np.radians(turn)
        return np.array(((half + out) * np.sin(way), middle - (depth + out) * np.cos(way), high))

    def rib(high: float, wide_bone: float, paint: str, out: float) -> Form:
        turns = (118, 92, 66, 44, 26)
        return limb([round_it(high - 0.050 * (118 - turn) / 92 + 0.030 * float(rise(np.array(turn), 40, 20)), turn, out) for turn in turns], [wide_bone * share for share in (0.7, 1.0, 1.0, 0.9, 0.5)], upper, paint, melt=0.009 if paint == skin else 0.003)

    ribs = [rib(chest - 0.050 - 0.040 * number, 0.0150, skin, 0.000) for number in range(5)]
    bared = [rib(chest - 0.070 - 0.040 * number, 0.0115, "bone", 0.000) for number in range(1, 4)]
    wound = ball(round_it(chest - 0.155, 62, 0.012), (0.085, 0.030, 0.074), upper, "sinew", facing(round_it(chest, 62) * (1, 1, 0) - (0, back, 0)), melt=0.010, cut=True)
    return [
        limb([(0, middle, high) for high, _, middle, _ in shape.trunk], [(half, depth) for _, half, _, depth in shape.trunk], ("pelvis", "spine_01", "spine_02", "spine_03"), skin, rounds=8),
        *both(
            limb([(0.024, back + 0.040, collar[2] + 0.012), 0.5 * (collar + shoulder) + (0, 0.022, 0.012), shoulder], [(0.066, 0.060), (0.064, 0.062), (shape.shoulder, shape.shoulder)], ("spine_03", "clavicle_l", "upperarm_l"), skin, wide=(0, 1, 0), melt=0.040),
            ball(shoulder + 0.12 * (build.at("lowerarm_l") - shoulder), shape.shoulder * np.array((1.05, 1.08, 1.08)), ("clavicle_l", "upperarm_l"), skin, melt=0.022),
            # The slab of its breast, with a sharp lower edge.
            ball((wide * 0.46, back - deep * 0.80, chest + 0.040), (0.112, 0.036, 0.064), upper, skin, facing((0.34, -1, 0.16), (-0.25, 0, 1)), melt=0.012),
            # From the armpit down the side.
            limb([shoulder + (-0.040, 0.046, -0.060), round_it(chest - 0.060, 108, 0.004), round_it(chest - 0.200, 106, -0.006)], [0.040, 0.034, 0.014], ("spine_03", "spine_02"), skin, melt=0.035),
            limb([build.at("head") + (0.030, 0.060, 0.000), build.at("neck_01") + (0.052, 0.046, 0.020), shoulder + (-0.040, 0.040, 0.034)], [0.030, 0.044, 0.030], ("head", "neck_01", "spine_03", "clavicle_l"), skin, melt=0.034),
            limb([collar + (-0.010, -0.040, 0.000), 0.5 * (collar + shoulder) + (0, -0.044, 0.030), shoulder + (-0.020, -0.024, 0.044)], [0.0130, 0.0120, 0.0110], ("spine_03", "clavicle_l"), skin, melt=0.014),
            *ribs,
            *[ball(round_it(high, 13, -0.004), (0.034, 0.014, 0.027), ("spine_01", "spine_02"), skin, melt=0.010) for high in (1.150 * SIZE, 1.098 * SIZE, 1.046 * SIZE)],
            limb([round_it(0.985 * SIZE, 88, -0.004), round_it(1.005 * SIZE, 60, 0.004), round_it(0.970 * SIZE, 38, 0.0)], [0.018, 0.020, 0.012], ("pelvis",), skin, melt=0.022),
        ),
        wound,
        *bared,
    ]


# Its legs


def goat_leg(build: Build) -> list[Form]:
    """The left leg in its fur, to the hoof."""
    hip, knee, hock, pastern = (build.at(bone) for bone in ("thigh_l", "calf_l", "foot_l", "ball_l"))
    down = np.array((0, 0.25, -1))
    fall: dict[str, Any] = {"grain": down}
    back = np.array((0, 1.0, 0))

    def between(one: np.ndarray, other: np.ndarray, share: float) -> np.ndarray:
        return one + share * (other - one)

    locks = [
        limb([root + 0.020 * down, root + 0.030 * out + 0.055 * down, root + 0.034 * out + 0.115 * down], [(0.026, 0.020), (0.020, 0.013), (0.002, 0.002)], ("thigh_l",), "pelt", melt=0.022, **fall)
        for share, turn in ((0.30, 1.6), (0.34, 2.5), (0.52, 1.1), (0.56, 2.1), (0.60, 3.0), (0.78, 1.7), (0.82, 2.6))
        for out in [np.array((np.sin(turn), -np.cos(turn), 0))]
        for root in [between(hip, knee, share) + float(np.interp(share, (0.28, 0.66, 1.0), (0.096, 0.072, 0.050))) * out]
    ]
    tufts = [limb([between(knee, hock, share) + 0.030 * back, between(knee, hock, share + 0.12) + 0.062 * back, between(knee, hock, share + 0.30) + 0.080 * back], [(0.022, 0.026), (0.016, 0.017), (0.002, 0.002)], ("calf_l",), "pelt", melt=0.020, **fall) for share in (0.30, 0.52, 0.74)]
    return [
        limb([hip + (-0.026, 0.006, 0.050), between(hip, knee, 0.28) + (0.004, 0.010, 0), between(hip, knee, 0.66), knee + (0, -0.004, 0)], [(0.096, 0.112), (0.094, 0.112), (0.070, 0.082), (0.052, 0.062)], ("pelvis", "thigh_l", "calf_l"), "pelt", melt=0.050, rounds=6, **fall),
        limb([knee, between(knee, hock, 0.28) + 0.010 * back, between(knee, hock, 0.70), hock], [(0.052, 0.062), (0.054, 0.068), (0.037, 0.046), (0.031, 0.040)], ("thigh_l", "calf_l", "foot_l"), "pelt", melt=0.030, rounds=6, **fall),
        ball(hock + (0, 0.022, 0.014), (0.022, 0.030, 0.036), ("calf_l", "foot_l"), "pelt", melt=0.022, **fall),
        limb([hock, between(hock, pastern, 0.45), pastern + (0, 0.020, 0.050)], [(0.032, 0.042), (0.027, 0.032), (0.030, 0.034)], ("foot_l",), "pelt", melt=0.020, **fall),
        *tufts,
        *locks,
        *[limb([pastern + (0.022 * np.sin(turn), 0.014 - 0.022 * np.cos(turn), 0.060), pastern + (0.040 * np.sin(turn), 0.010 - 0.046 * np.cos(turn), 0.030), pastern + (0.050 * np.sin(turn), 0.008 - 0.058 * np.cos(turn), 0.004)], [0.021, 0.018, 0.002], ("ball_l",), "pelt", melt=0.012, **fall) for turn in np.linspace(0, 2 * np.pi, 7)[:-1] + 0.5],
    ]


def hooves(build: Build) -> list[Form]:
    pastern = build.at("ball_l") * (1, 1, 0)
    toes = [limb([pastern + (way * 0.017, 0.016, 0.062), pastern + (way * 0.022, -0.026, 0.030), pastern + (way * 0.017, -0.074, 0.008)], [(0.021, 0.030), (0.026, 0.036), (0.014, 0.018)], "ball_l", "hoof") for way in (-1, 1)]
    return [trimmed(form, (0, 0, 0.001), (0, 0, -1)) for form in both(*toes)]


def spikes(build: Build, skin: Clay) -> tuple[list, list[float], list[str]]:
    """Horn grown out of its back along the spine and out of its shoulders, and claws on its hands."""
    lines, thick, bones = [], [], []
    for high, long, bone in ((1.500, 0.060, "neck_01"), (1.430, 0.085, "spine_03"), (1.350, 0.100, "spine_03"), (1.270, 0.095, "spine_03"), (1.190, 0.080, "spine_02"), (1.110, 0.065, "spine_01"), (1.035, 0.050, "pelvis")):
        root = on_skin(skin, np.array((0, 0.0, high * SIZE)), np.array((0, 1.0, 0)))
        lines.append([root - (0, 0.014, 0), root + long * np.array((0, 0.62, 0.30)), root + long * np.array((0, 1.0, 0.95))])
        thick.append(0.0135 + 0.05 * long)
        bones.append(bone)
    shoulder = build.at("upperarm_l")
    for side, letter in ((1, "l"), (-1, "r")):
        for aside, back, long in ((0.35, -0.55, 0.070), (0.62, 0.05, 0.095), (0.40, 0.65, 0.075)):
            way = unit((aside, back, 0.80))
            root = on_skin(skin, shoulder, way)
            lines.append([(root - 0.014 * way) * (side, 1, 1), (root + 0.5 * long * way) * (side, 1, 1), (root + long * unit(way + (0.1, 0, 0.6))) * (side, 1, 1)])
            thick.append(0.0170)
            bones.append(f"upperarm_{letter}")
        axes = hand_axes(build)
        for finger in (*FINGERS, "thumb"):
            last, end = build.at(f"{finger}_03_l"), build.tip(f"{finger}_03_l")
            ahead = unit(end - last)
            tip = last + 0.36 * (end - last)
            lines.append([tip * (side, 1, 1), (tip + 0.026 * ahead + 0.004 * axes.back) * (side, 1, 1), (tip + 0.052 * ahead - 0.012 * axes.back) * (side, 1, 1)])
            thick.append(0.0105)
            bones.append(f"{finger}_03_{letter}")
    return lines, thick, bones


def on_skin(skin: Clay, start: np.ndarray, way: np.ndarray, reach: float = 0.40) -> np.ndarray:
    """Where a line from inside a body comes out of its skin."""
    line = (start + np.linspace(0, reach, 200)[:, None] * way).astype(np.float32)
    inside = skin.distance(line, reach) < 0
    return line[np.flatnonzero(inside)[-1]] if inside.any() else line[0]


def tail(build: Build) -> list[Form]:
    line = [np.array(place, np.float32) for place in FLAYER_TAIL.line]
    names = tuple(FLAYER_TAIL.names)
    barb = [limb([line[-1] + (0, -0.020, -0.012), line[-1] + (way * 0.034, 0.020, 0.010), line[-1] + (way * 0.012, 0.070, 0.044), line[-1] + (0, 0.120, 0.080)], [(0.012, 0.010), (0.016, 0.008), (0.012, 0.007), (0.002, 0.002)], names[-1:], "spine horn", melt=0.006) for way in (-1, 1)]
    barb.append(limb([line[-1] + (0, 0.004, 0), line[-1] + (0, 0.080, 0.052)], [(0.024, 0.007), (0.012, 0.006)], names[-1:], "spine horn", wide=(1, 0, 0), melt=0.006))
    return [limb([line[0] + (0, -0.050, 0.040), *line], [(0.058, 0.060), (0.050, 0.050), (0.038, 0.036), (0.030, 0.029), (0.025, 0.024), (0.020, 0.020), (0.016, 0.016), (0.012, 0.012)], ("pelvis", *names), "charred", rounds=5), *barb]


SKINNED_CLOTH = grim.bloodied(dyed(grim.cloth(0.8, seed=9, weave=0.0), SKINNED), (0, -0.20, 0.95), (0.14, 0.12, 0.22))
"""Rags of skin, bloody."""


def buckled(build: Build, at: np.ndarray) -> Piece:
    """What its belt is closed with: a man's skull."""
    return Piece(Clay(human_skull(build, at + (0, 0, -0.040), 0.60)), MESH, 0.0024, 460)


def figure(skeleton: Skeleton, hide: Paint = charred, worn: Paint = SKINNED_CLOTH, on_belt: Callable[[Build, np.ndarray], Piece] = buckled) -> Figure:
    build = Build("man", for_blender(skeleton), shape())
    skin = Clay([*trunk(build), *(form.but(paint="charred") for form in [*neck(build), *both(*arm(build), *hand(build))])])
    head = build.head
    teeth, thick = jaws()
    teeth = [[head.there(place) for place in line] for line in teeth]
    thick = [size * head.size for size in thick]
    grown, grown_thick, grown_bones = spikes(build, skin)
    legs = both(*goat_leg(build))
    bell = Skirt(build, 1.030 * SIZE, 0.46 * SIZE, 0.050, folds=9, deep=0.016, torn=0.40, seed=4, loose=0.022)
    sides = [Slit(way * np.pi / 2, 1.55, bell.top + 0.36) for way in (-1, 1)]
    hips = Clay([*skin.forms, *legs])

    def on_hips(turn: float, high: float, off: float) -> np.ndarray:
        """A place this far off its hips, this far round from the front."""
        way = np.array((np.sin(turn), -np.cos(turn), 0))
        return on_skin(hips, np.array((0, build.ring(high)[1], high)), way) + off * way

    belt = limb([on_hips(turn, bell.top - 0.020 + 0.016 * np.cos(turn), 0.006) for turn in np.linspace(0, 2 * np.pi, 17)], [(0.0290, 0.0135)] * 17, ("pelvis",), "strap", wide=(0, 0, 1))
    buckle = on_belt(build, on_hips(0.0, bell.top - 0.040, 0.046) + (0, 0, 0.040))
    throat = build.at("neck_01") + 0.42 * (build.at("head") - build.at("neck_01"))
    ring = hoop(throat, unit(build.at("head") - build.at("neck_01")), (0.094, 0.099), 0.0120, 0.0420, "neck_01", "iron")
    breast = on_skin(skin, np.array((0.02, 0, 1.36 * SIZE)), np.array((0, -1.0, 0)))
    low = on_skin(skin, np.array((0.045, 0, 1.20 * SIZE)), np.array((0, -1.0, 0)))
    pieces = [
        Piece(skin, MESH, 0.0048, 2500),
        Piece(Clay(head.put(skull())), MESH, 0.0034, 1150),
        Piece(Clay(head.put(both(ball(SOCKET + (0, 0.002, 0), 0.0115, "head", "ember")))), MESH, 0.0024, 60),
        Piece(horns_clay(teeth, thick, ["head"] * len(teeth), "tooth"), MESH, ready=horns_mesh(teeth, thick, sides=4, rings=2)),
        Piece(Clay(head.put(horns())), MESH, 0.0042, 440),
        Piece(horns_clay(grown, grown_thick, grown_bones, "spine horn"), MESH, ready=horns_mesh(grown, grown_thick, sides=5, rings=2)),
        Piece(Clay(legs), MESH, 0.0054, 1080),
        Piece(Clay(hooves(build)), MESH, 0.0046, 160),
        Piece(Clay(tail(build)), MESH, 0.0050, 300),
        Piece(Clay([rags(bell, sides)]), MESH, 0.0066, 340),
        Piece(Clay([belt]), MESH, 0.0046, 170),
        buckle,
        Piece(Clay([ring]), MESH, 0.0040, 90),
        chain([throat + (0.010, -0.112, -0.010), breast + (0, -0.018, 0.02), low + (0, -0.016, 0)], 0.052, MESH, ("spine_03",)),
    ]
    paints = {
        **grim.PAINTS, "charred": lit(hide, head.there(SOCKET), 0.018, 0.045, EMBER, 0.35), "socket": lit(grim.hollow, head.there(SOCKET), 0.012, 0.034, EMBER, 0.6), "sinew": lambda spots: Coat(mix(rgb("#1e0705"), rgb("#5a1410"), strands(spots.at, spots.grain, 0.0060, 0.050, 4)), 0.40), "gullet": lambda spots: Coat(np.broadcast_to(rgb("#2a0a08"), spots.at.shape), 0.4),
        "pelt": pelt, "hoof": hoof, "tooth": tooth, "ember": ember, HORN: horned, "spine horn": spine_horn, "iron": dyed(grim.iron, (0.62, 0.55, 0.54)),
        "cloth": worn,
    }
    face = head.there((0, -0.080, -0.020))
    return Figure(pieces, paints, side=1280, attention=lambda points: 1 + 0.9 * rise(np.linalg.norm((points - face) / (0.14, 0.14, 0.15), axis=-1), 1.3, 0.8), size=SIZE)


def human_skull(build: Build, at: np.ndarray, size: float) -> list[Form]:
    """A man's skull without its jaw, worn as a buckle."""
    skull = bare_skull(build).pieces[1].clay.forms
    return [placed(form, at - size * build.head.at, size).but(bones=("pelvis",), paint="hollow" if form.paint == "hollow" else "bone") for form in skull]
