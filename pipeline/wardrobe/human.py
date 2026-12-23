"""Human heads: one skull and face, turned young or old, a woman's or a man's, whole or scarred, by numbers."""
from dataclasses import dataclass, replace

import numpy as np

from body import SKIN
from build import Build
from forms import Form, ball, both, facing, limb, shaped
from joint import faded
from noise import blotches, cloudy
from paint import Coat, Paint, Spots, mix, rgb, rise
from skins import BRUISE, FLUSH, GRIME, MUD, dirtied, flesh

FACE = "face"
EYE = np.array([0.0315, -0.0690, 0.0080], np.float32)
EYE_SIZE = 0.0130
LIPS, MOUTH, STUBBLE, SOOT, SCAR = rgb("#b0625a"), rgb("#2a1210"), rgb("#8d8078"), rgb("#2b2321"), rgb("#e9c1b4")


@dataclass(frozen=True)
class Face:
    """How a face differs from a lean young man's; 0 is his, or none."""

    jaw: float = 1.0
    """How wide and heavy the jaw is."""
    brow: float = 1.0
    nose: float = 1.0
    """How long the nose is."""
    hook: float = 0.0
    """How far its bridge stands out, in metres."""
    lips: float = 1.0
    rosy: float = 0.75
    """How red the lips are."""
    gaunt: float = 0.6
    """How deep its cheeks and temples are sunk, 0 to 1."""
    age: float = 0.0
    """0 young, 1 very old: sagging, wrinkled, its lips thin and its ears long."""
    iris: str = "#7d8f86"
    blind: bool = False
    """Its left eye is milky."""
    soot: float = 0.55
    """How much soot is rubbed round its eyes."""
    scar: bool = False


WOMAN = Face(jaw=0.66, brow=0.15, nose=0.80, lips=1.55, gaunt=0.45)
MAN = Face(jaw=0.86, brow=1.10, nose=1.06, lips=0.80, gaunt=0.75, rosy=0.30, iris="#8a8466")


def aged(face: Face) -> Face:
    return replace(face, age=1.0, gaunt=1.0, nose=face.nose * 1.14, hook=0.0042, lips=face.lips * 0.55, brow=face.brow * 1.25, soot=0.30, iris="#93a0a3")


def scarred(face: Face) -> Face:
    return replace(face, scar=True, blind=True, gaunt=0.75, hook=0.0030, soot=0.20)


NAPE = 0.032
"""How softly a head's back runs into the neck, in metres."""


def skull(face: Face) -> list[Form]:
    jaw, gaunt = face.jaw, face.gaunt
    return [
        ball((0, 0.012, 0.032), (0.0745, 0.0975, 0.0890), "head", FACE, melt=NAPE),
        ball((0, -0.024, -0.030), (0.0430 + 0.0150 * jaw, 0.0660, 0.0800), "head", FACE, melt=0.030),
        *both(
            limb([(0.062 * jaw, 0.006, -0.034), (0.0575 * jaw, -0.010, -0.078), (0.031 * jaw, -0.066, -0.106), (0, -0.087, -0.111)], [0.0145 * jaw, 0.0160 * jaw, 0.0155 * jaw, 0.0160 * jaw], "head", FACE, melt=0.024),
            ball((0.0470, -0.0570, -0.0140), (0.0215, 0.0190, 0.0130), "head", FACE, facing((0.5, -0.8, 0.1)), melt=0.024),
            ball((0.0560 + 0.0220 * jaw, -0.0480, -0.0500), np.array((0.0190, 0.0230, 0.0260)) * (0.75 + 0.35 * gaunt), "head", FACE, melt=0.030, cut=True),
            ball((0.0900, -0.0420, 0.0360), np.array((0.0190, 0.0250, 0.0240)) * (0.70 + 0.35 * gaunt), "head", FACE, melt=0.030, cut=True),
        ),
        ball((0, -0.0740, -0.0560), (0.0310, 0.0215, 0.0330), "head", FACE, melt=0.018),
        ball((0, -0.0910, -0.1070), (0.0185 * jaw, 0.0140, 0.0150), "head", FACE, melt=0.016),
    ]


def features(face: Face) -> list[Form]:
    long, age = face.nose, face.age
    tip = -0.0315 * long - 0.004 * age
    nose = [
        limb([(0, -0.0860, 0.0290), (0, -0.0985 - face.hook, 0.0020), (0, -0.1110, tip + 0.004)], [(0.0080, 0.0100), (0.0088 + 0.4 * face.hook, 0.0115), (0.0104, 0.0115)], "head", FACE, melt=0.012),
        ball((0, -0.1120 - 0.002 * age, tip), (0.0112, 0.0118, 0.0102), "head", FACE, melt=0.008),
        *both(ball((0.0112, -0.1035, tip - 0.0045), (0.0072, 0.0110, 0.0075), "head", FACE, melt=0.006), ball((0.0058, -0.1080, tip - 0.0105), (0.0036, 0.0055, 0.0042), "head", "inside", melt=0.002, cut=True)),
    ]
    heavy = face.brow
    eyes = both(
        ball((0.0322, -0.0955, 0.0080), (0.0205, 0.0235, 0.0135), "head", FACE, melt=0.013, cut=True),
        limb([(0.008, -0.0850, 0.0285), (0.030, -0.0845 - 0.002 * heavy, 0.0345 - 0.002 * age), (0.056, -0.0620, 0.0245 - 0.004 * age)], [0.0060 + 0.0025 * heavy, 0.0068 + 0.0027 * heavy, 0.0064 + 0.0018 * heavy], "head", FACE, melt=0.016),
        ball(EYE, EYE_SIZE, "head", "eye"),
        limb([EYE + (-0.0145, -0.0063, -0.0022), EYE + (-0.0030, -0.0117, 0.0088 - 0.001 * age), EYE + (0.0070, -0.0100, 0.0076 - 0.002 * age), EYE + (0.0155, -0.0018, -0.0012 - 0.001 * age)], [0.0023, 0.0040, 0.0041, 0.0024], "head", FACE, melt=0.004),
        limb([EYE + (-0.0145, -0.0063, -0.0028), EYE + (0.0010, -0.0102, -0.0098), EYE + (0.0155, -0.0018, -0.0028)], [0.0020, 0.0031, 0.0020], "head", FACE, melt=0.007),
        # The bags under tired eyes.
        limb([EYE + (-0.0110, -0.0070, -0.0130), EYE + (0.0030, -0.0085, -0.0175 - 0.002 * age), EYE + (0.0160, -0.0010, -0.0120)], [0.0018, 0.0034 + 0.0016 * age, 0.0018], "head", FACE, melt=0.007),
    )
    full, line = face.lips, -0.0700
    lips = [
        ball((0, -0.0840, line), (0.0280, 0.0125, 0.0185), "head", FACE, melt=0.010),
        limb([(-0.0245, -0.0835, line - 0.0015), (0, -0.0930, line + 0.0055), (0.0245, -0.0835, line - 0.0015)], [0.0026, 0.0040 + 0.0016 * full, 0.0026], "head", FACE, melt=0.005),
        limb([(-0.0215, -0.0840, line - 0.0050), (0, -0.0940, line - 0.0070), (0.0215, -0.0840, line - 0.0050)], [0.0028, 0.0045 + 0.0025 * full, 0.0028], "head", FACE, melt=0.003),
        # From the nose's wings down past the mouth's corners: a scowl.
        *both(limb([(0.0205, -0.0960, -0.0330), (0.0310, -0.0880, -0.0560), (0.0345, -0.0790, -0.0800)], [0.0014, 0.0018 + 0.0014 * age, 0.0012], "head", FACE, melt=0.006, cut=True)),
    ]
    ears = both(
        ball((0.0790, 0.0160, -0.0050 - 0.003 * age), (0.0078, 0.0180, 0.0300 + 0.005 * age), "head", FACE, facing((0.45, 1, 0.12)), melt=0.006),
        ball((0.0858, 0.0110, -0.0020), (0.0060, 0.0098, 0.0185), "head", FACE, facing((0.45, 1, 0.12)), melt=0.006, cut=True),
    )
    return [*nose, *eyes, *lips, *ears, *(sagging() if age > 0.5 else [])]


def sagging() -> list[Form]:
    """Jowls, and the skin that hangs under an old chin."""
    return [
        *both(limb([(0.0430, -0.0540, -0.0720), (0.0420, -0.0520, -0.1000), (0.0280, -0.0580, -0.1180)], [0.0080, 0.0115, 0.0070], "head", FACE, melt=0.018)),
        limb([(0, -0.0700, -0.1140), (0, -0.0480, -0.1220), (0, -0.0200, -0.1480)], [(0.0060, 0.0100), (0.0050, 0.0120), (0.0050, 0.0080)], ("head", "neck_01"), FACE, melt=0.016),
    ]


# Paint


def beside(points: np.ndarray) -> np.ndarray:
    """A head's own points, those of its right side laid over the left."""
    return points * np.where(points[:, :1] < 0, (-1, 1, 1), 1)


def from_lines(points: np.ndarray, lines: list[list[tuple[float, float, float]]], depth: float = 0.35) -> np.ndarray:
    """How far each point is from the nearest of these lines, minding less how deep under the skin they lie."""
    squeeze = np.array((1, depth, 1), np.float32)
    found = np.full(len(points), 9.0, np.float32)
    for line in lines:
        places = np.array(line, np.float32) * squeeze
        for start, end in zip(places[:-1], places[1:]):
            along = end - start
            share = np.clip((points * squeeze - start) @ along / max(along @ along, 1e-12), 0, 1)[:, None]
            found = np.minimum(found, np.linalg.norm(points * squeeze - start - share * along, axis=-1))
    return found


CROW = [[(0.050, -0.066, 0.010 + 0.006 * way), (0.066, -0.046, 0.010 + 0.017 * way)] for way in (-1, 0, 1)]
UNDER_EYES = [[(0.016, -0.080, -0.011), (0.034, -0.080, -0.017), (0.050, -0.066, -0.010)]]
LIP_LINES = [[(across, -0.093, -0.0610), (across * 1.15, -0.090, -0.0500)] for across in (0.003, 0.009, 0.015)]
SCARS = [[(0.012, -0.080, 0.090), (0.026, -0.085, 0.045), (0.034, -0.082, 0.010), (0.044, -0.070, -0.030), (0.050, -0.055, -0.066)]]


def face_paint(build: Build, face: Face) -> Paint:
    place, age = build.head, face.age

    def paint(spots: Spots) -> Coat:
        at = place.own(spots.at)
        left = beside(at)
        x, y, z = left.T
        front = rise(-y, 0.02, 0.06)

        def near(middle: tuple[float, float, float], size: tuple[float, float, float]) -> np.ndarray:
            return rise(np.linalg.norm((left - np.array(middle)) / np.array(size), axis=-1), 1.25, 0.35)

        colour = flesh(spots.at)
        red = np.maximum.reduce([0.45 * near((0.048, -0.070, -0.026), (0.022, 0.030, 0.018)), 0.80 * near((0, -0.120, -0.034), (0.015, 0.018, 0.013)), 0.35 * near((0.084, 0.012, -0.008), (0.016, 0.03, 0.04))])
        colour = mix(colour, FLUSH, red)
        colour = mix(colour, BRUISE, (0.45 + 0.2 * age) * near(tuple(EYE + (0, -0.010, -0.010)), (0.024, 0.022, 0.019)))
        sunk = near((0.058, -0.052, -0.052), (0.026, 0.030, 0.028))
        colour = mix(colour, GRIME, 0.40 * face.gaunt * sunk)
        colour = dirtied(colour, spots.at, np.clip(0.40 + 0.25 * rise(z, -0.06, -0.12) + 0.25 * rise(z, 0.05, 0.09), 0, 1))
        soot = rise(np.linalg.norm((left - EYE - (0.002, -0.008, -0.002)) / (0.030, 0.030, 0.0185), axis=-1) + 0.45 * (cloudy(spots.at, 0.012, 61) - 0.5), 1.05, 0.55)
        runs = rise(np.abs(x - 0.031 - 0.004 * np.sin(z * 160)), 0.0050, 0.0015) * rise(z, -0.050, -0.010) * (z < 0.0) * front
        colour = mix(colour, SOOT, face.soot * np.maximum(soot, 0.75 * runs * cloudy(spots.at, 0.01, 62)))
        browed = rise(from_lines(left, [[(0.010, -0.088, 0.0295), (0.032, -0.088, 0.0375 - 0.003 * age), (0.055, -0.066, 0.0285)]]) + 0.0016 * (blotches(spots.at, 0.0030, 35) - 0.5), 0.0040, 0.0018)
        colour = mix(colour, STUBBLE * (0.45 + 0.5 * age), 0.80 * browed)
        # A shaved scalp, its hair growing back.
        scalp = rise(z + 0.55 * y, 0.045, 0.058) * (1 - near((0.082, 0.012, -0.005), (0.020, 0.030, 0.040)))
        scalp = np.maximum(scalp, rise(y, 0.030, 0.050) * rise(z, -0.075, -0.055))
        bristle = rise(blotches(spots.at, 0.0026, 33), 0.35, 0.75)
        colour = mix(colour, STUBBLE, scalp * (0.30 + 0.35 * bristle))
        # The mouth, shut and cracked.
        line = -0.0700 - 0.0016 * rise(x, 0.008, 0.022)
        inside = rise(np.hypot(x / 0.0262, (z - line) / (0.0062 + 0.0036 * face.lips)), 1.05, 0.80) * front
        cracks = rise(np.sin(x * 2 * np.pi / 0.0042 + 2 * np.sin(x * 900)), 0.55, 0.95)
        colour = mix(colour, mix(LIPS, BRUISE, np.full(len(x), 0.45 * age)) * (1 - 0.22 * cracks)[:, None], face.rosy * inside)
        parted = rise(np.abs(z - line), 0.0020, 0.0007) * rise(x, 0.0270, 0.0235) * front
        colour = mix(colour, MOUTH, parted)
        wrinkles = age * wrinkled(left)
        marks = 0.35 * rise(from_lines(left, UNDER_EYES), 0.0022, 0.0004) * (1 - 0.5 * age)
        colour = colour * (1 - 0.30 * np.maximum(wrinkles, marks))[:, None]
        relief = 0.00025 * blotches(spots.at, 0.0028, 2) - 0.0014 * wrinkles - 0.0006 * marks - 0.0010 * parted - 0.0004 * inside * cracks
        if face.scar:
            colour, relief = with_scar(colour, relief, at)
        return Coat(colour, 0.55 - 0.08 * inside + 0.12 * scalp, 0, relief)

    return paint


def wrinkled(left: np.ndarray) -> np.ndarray:
    """An old face's lines: across the brow, by the eyes and round the mouth, 0 to 1."""
    x, y, z = left.T
    wave = z + 0.0030 * np.sin(x * 120) - 0.10 * x
    brow = rise(np.sin(wave * 2 * np.pi / 0.0105), 0.55, 0.95) * rise(z, 0.038, 0.044) * rise(z, 0.080, 0.070) * rise(x, 0.055, 0.040) * (y < -0.03)
    drawn = rise(from_lines(left, [*CROW, *LIP_LINES, *UNDER_EYES]), 0.0020, 0.0004)
    creased = rise(np.sin((z * 1.1 + y * 0.5) * 2 * np.pi / 0.0120 + 3 * x / 0.05), 0.60, 0.98) * rise(z, -0.055, -0.075) * rise(x, 0.030, 0.042) * rise(y, 0.000, -0.030) * 0.30
    return np.clip(np.maximum.reduce([brow, drawn, creased]), 0, 1)


def with_scar(colour: np.ndarray, relief: np.ndarray, at: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """A cut from its brow through its left eye to its jaw, sewn up with thread."""
    away = from_lines(at, SCARS, 0.12) + 0.0010 * (blotches(at, 0.005, 71) - 0.5)
    ridge = rise(away, 0.0062, 0.0030) * (at[:, 1] < 0)
    slit = rise(away, 0.0020, 0.0008) * (at[:, 1] < 0)
    stitch = rise(np.abs((at[:, 2] % 0.0125) - 0.006), 0.0013, 0.0006) * rise(away, 0.0088, 0.0074) * (at[:, 1] < 0) * (np.abs(at[:, 2] - 0.008) > 0.012)
    colour = mix(mix(mix(colour, SCAR * 0.92, 0.75 * ridge), LIPS * 0.6, slit), MUD * 0.35, stitch)
    return colour, relief + 0.0011 * ridge - 0.0016 * slit + 0.0012 * stitch


def eye_paint(build: Build, face: Face) -> Paint:
    place, iris = build.head, rgb(face.iris)

    def paint(spots: Spots) -> Coat:
        at = place.own(spots.at)
        way = (beside(at) - EYE) / EYE_SIZE
        turn = np.degrees(np.arctan2(np.hypot(way[:, 0] + 0.03, way[:, 2] - 0.02), -way[:, 1]))
        colour = mix(rgb("#ded3bd"), rgb("#b56a5c"), rise(np.abs(way[:, 0]), 0.45, 0.95) * 0.85)
        colour = mix(colour, iris * 0.35, rise(turn, 33, 30))
        colour = mix(colour, iris, rise(turn, 27, 20))
        colour = mix(colour, rgb("#060404"), rise(turn, 12, 9))
        if face.blind:
            colour = np.where(at[:, :1] > 0, mix(rgb("#cfcdbf"), rgb("#a9b3b4"), rise(turn, 34, 20)), colour)
        glint = np.hypot(way[:, 0] - 0.20, way[:, 2] - 0.26)
        return Coat(mix(colour, np.ones(3), 0.9 * rise(glint, 0.15, 0.08) * (way[:, 1] < 0)), 0.12)

    return paint


def inside(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(MOUTH, spots.at.shape), 0.7)


def head(build: Build, face: Face) -> tuple[list[Form], dict[str, Paint]]:
    """A head without its neck, and the paints of both."""
    paint = faded(build, face_paint(build, face))
    return build.head.put([*skull(face), *features(face)]), {SKIN: paint, FACE: paint, "eye": eye_paint(build, face), "inside": inside}
