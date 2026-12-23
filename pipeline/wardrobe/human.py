"""Human heads: one skull and face, turned young or old, a woman's or a man's, whole or scarred, by numbers."""
from dataclasses import dataclass, replace

import numpy as np

from body import SKIN
from build import Build
from forms import Form, ball, both, facing, limb, shaped
from joint import faded
from noise import blotches, cloudy
from paint import Coat, Paint, Spots, from_lines, mix, rgb, rise
from scar import blinded, through
from skins import BRUISE, FLUSH, GRIME, dirtied, flesh

FACE = "face"
EYE = np.array([0.0315, -0.0690, 0.0080], np.float32)
EYE_SIZE = 0.0130
LIPS, MOUTH, STUBBLE, SOOT = rgb("#b0625a"), rgb("#2a1210"), rgb("#8d8078"), rgb("#2b2321")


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
    eyes: float = 1.0
    """How large the eyes are."""
    slim: float = 1.0
    """How wide the nose is."""
    full: float = 0.0
    """How round its cheeks are, 0 to 1."""
    short: float = 0.0
    """How much shorter it is from the eyes to the chin, as a share."""
    soot: float = 0.55
    """How much soot is rubbed round its eyes."""
    scar: bool = False
    """It was cut open through its left eye, which is blind now, and sewn up."""

    def common(self, points: np.ndarray) -> np.ndarray:
        """A head's own points, laid out as a face that isn't shorter: where all of a face's features and paint are put."""
        return points * np.where(points[:, 2:] < 0, (1, 1, 1 / (1 - self.short)), 1).astype(np.float32)

    def placed(self, form: Form) -> Form:
        """A form of the common face, on this one."""
        low = form.low * (1, 1, 1 - self.short if form.low[2] < 0 else 1)
        return form.but(distance=lambda points: form.distance(self.common(points)), low=low.astype(np.float32))


WOMAN = Face(jaw=0.55, brow=0.0, nose=0.72, slim=0.76, lips=1.75, rosy=0.9, gaunt=0.0, full=1.0, eyes=1.16, short=0.12, soot=0.22)
MAN = Face(jaw=0.86, brow=1.10, nose=1.06, lips=0.80, gaunt=0.75, rosy=0.30, iris="#8a8466")


def aged(face: Face) -> Face:
    return replace(face, age=1.0, gaunt=max(face.gaunt, 0.60), full=0.35 * face.full, nose=face.nose * 1.14, slim=face.slim * 1.08, hook=0.0036 * face.slim, lips=face.lips * 0.55, rosy=0.45, brow=face.brow * 1.25 + 0.1, eyes=face.eyes * 0.94, soot=0.30, iris="#93a0a3")


def scarred(face: Face) -> Face:
    return replace(face, scar=True)


NAPE = 0.032
"""How softly a head's back runs into the neck, in metres."""


def skull(face: Face) -> list[Form]:
    jaw, sunk = face.jaw, 0.55 + 0.60 * face.gaunt
    bone, chin = 0.0068 + 0.0066 * jaw, -0.0910 + 0.0095 * face.full
    forms = [
        ball((0, 0.012, 0.032), (0.0745, 0.0975, 0.0890), "head", FACE, melt=NAPE),
        ball((0, -0.024, -0.030), (0.0430 + 0.0150 * jaw + 0.0055 * face.full, 0.0660, 0.0800), "head", FACE, melt=0.030),
        *both(
            limb([(0.0447 + 0.0100 * jaw, 0.006, -0.034), (0.0337 + 0.0183 * jaw, -0.010, -0.078), (0.0105 + 0.0188 * jaw, -0.066 + 0.006 * face.full, -0.106), (0, chin + 0.004, -0.111)], [bone, 1.10 * bone, 1.07 * bone, 1.10 * bone], "head", FACE, melt=0.024),
            ball((0.0470 - 0.0050 * face.full, -0.0570 + 0.0010 * face.full, -0.0140), (0.0215 - 0.0020 * face.full, 0.0190, 0.0130), "head", FACE, facing((0.5, -0.8, 0.1)), melt=0.024 + 0.010 * face.full),
            *([
                ball((0.0560 + 0.0220 * jaw, -0.0480, -0.0500), np.array((0.0190, 0.0230, 0.0260)) * sunk, "head", FACE, melt=0.030, cut=True),
                ball((0.0900, -0.0420, 0.0360), np.array((0.0190, 0.0250, 0.0240)) * sunk, "head", FACE, melt=0.030, cut=True),
            ] if face.gaunt else []),
        ),
        ball((0, -0.0740, -0.0560), (0.0310, 0.0215, 0.0330), "head", FACE, melt=0.018),
        ball((0, -0.0620, -0.0880), (0.0270 + 0.0080 * jaw - 0.0070 * face.full, 0.0220, 0.0240), "head", FACE, melt=0.022),
        ball((0, chin, -0.1070), (0.0105 + 0.0090 * jaw, 0.0135, 0.0145), "head", FACE, melt=0.018),
        # Round cheeks, and the soft side of the face from them down to the jaw.
        *(both(
            ball((0.0370, -0.0650, -0.0290), np.array((0.0180, 0.0130, 0.0160)) * face.full**0.5, "head", FACE, melt=0.030),
            ball((0.0365, -0.0360, -0.0600), np.array((0.0170, 0.0300, 0.0320)) * face.full**0.5, "head", FACE, melt=0.034),
        ) if face.full else []),
    ]
    return [face.placed(form) for form in forms]


def features(face: Face) -> list[Form]:
    long, slim, age = face.nose, face.slim, face.age
    tip = -0.0315 * long - 0.004 * age
    out = 0.0145 * (1 - slim)  # How much less than a man's it stands out.
    nose = [
        limb([(0, -0.0860, 0.0290), (0, -0.0985 + out - face.hook, 0.0020), (0, -0.1110 + out, tip + 0.004)], [(0.0080 * slim, 0.0100), ((0.0088 + 0.4 * face.hook) * slim, 0.0115), (0.0104 * slim, 0.0115)], "head", FACE, melt=0.012),
        ball((0, -0.1120 + out - 0.002 * age, tip), np.array((0.0112, 0.0118, 0.0102)) * slim**0.6, "head", FACE, melt=0.008),
        *both(ball((0.0112 * slim, -0.1035 + out, tip - 0.0045), np.array((0.0072, 0.0110, 0.0075)) * slim**0.6, "head", FACE, melt=0.006), ball((0.0058 * slim, -0.1080 + out, tip - 0.0105), np.array((0.0036, 0.0055, 0.0042)) * slim**0.5, "head", "inside", melt=0.002, cut=True)),
    ]
    heavy, large, lean = face.brow, face.eyes, 1 - face.full  # A lean face's brow runs back into its sunken temple.

    def by_eye(across: float, deep: float, high: float) -> np.ndarray:
        """A place on the left eye's ball or its lids, however large it is."""
        return EYE + large * np.array((across, deep, high))

    eyes = both(
        ball((0.0322, -0.0955 - 0.0030 * face.full, 0.0080), (0.0205 * large, 0.0235, 0.0135 * large), "head", FACE, melt=0.013, cut=True),
        limb([(0.008, -0.0850 + 0.004 * face.full, 0.0285), (0.030, -0.0845 - 0.002 * heavy + 0.007 * face.full, 0.0345 - 0.002 * age + 0.004 * face.full), (0.052, -0.0640 + 0.006 * face.full, 0.0265 - 0.004 * age + 0.004 * face.full), (0.064 - 0.005 * lean, -0.0440 + 0.016 * lean, 0.0200 - 0.002 * lean)], [0.0045 + 0.0038 * heavy, 0.0050 + 0.0043 * heavy, 0.0048 + 0.0031 * heavy, 0.0030], "head", FACE, melt=0.016),
        ball(EYE, EYE_SIZE * large, "head", "eye"),
        limb([by_eye(-0.0145, -0.0063, -0.0022), by_eye(-0.0030, -0.0117, 0.0078 - 0.001 * age), by_eye(0.0070, -0.0100, 0.0066 - 0.002 * age), by_eye(0.0155, -0.0018, -0.0012 - 0.001 * age + 0.0014 * face.full)], [0.0023, 0.0038, 0.0038, 0.0024], "head", FACE, melt=0.004),
        limb([by_eye(-0.0145, -0.0063, -0.0028), by_eye(0.0010, -0.0102, -0.0098), by_eye(0.0155, -0.0018, -0.0028)], [0.0020, 0.0030, 0.0020], "head", FACE, melt=0.007),
        # The bags under tired eyes.
        *([limb([by_eye(-0.0110, -0.0070, -0.0130), by_eye(0.0030, -0.0085, -0.0175 - 0.002 * age), by_eye(0.0160, -0.0010, -0.0120)], [0.0018, 0.0034 + 0.0016 * age, 0.0018], "head", FACE, melt=0.007)] if face.full < 1 else []),
    )
    full, line, corner = face.lips, -0.0700, 0.0245 - 0.0025 * face.full
    lips = [
        ball((0, -0.0840, line), (0.0280, 0.0125, 0.0185), "head", FACE, melt=0.010),
        limb([(-corner, -0.0835, line - 0.0015), (0, -0.0930, line + 0.0055), (corner, -0.0835, line - 0.0015)], [0.0026, 0.0040 + 0.0016 * full, 0.0026], "head", FACE, melt=0.005),
        limb([(0.003 - corner, -0.0840, line - 0.0050), (0, -0.0940, line - 0.0070), (corner - 0.003, -0.0840, line - 0.0050)], [0.0028, 0.0045 + 0.0025 * full, 0.0028], "head", FACE, melt=0.003),
        # From the nose's wings down past the mouth's corners: a scowl.
        *(both(limb([(0.0205, -0.0960, -0.0330), (0.0310, -0.0880, -0.0560), (0.0345, -0.0790, -0.0800)], [0.0014, 0.0018 + 0.0014 * age, 0.0012], "head", FACE, melt=0.006, cut=True)) if face.full < 1 else []),
    ]
    ears = both(
        ball((0.0790, 0.0160, -0.0050 - 0.003 * age), (0.0078, 0.0180, 0.0300 + 0.005 * age), "head", FACE, facing((0.45, 1, 0.12)), melt=0.006),
        ball((0.0858, 0.0110, -0.0020), (0.0060, 0.0098, 0.0185), "head", FACE, facing((0.45, 1, 0.12)), melt=0.006, cut=True),
    )
    return [face.placed(form) for form in [*nose, *eyes, *lips, *ears, *(sagging(face) if age > 0.5 else [])]]


def sagging(face: Face) -> list[Form]:
    """Jowls that hang softly over the jaw beside the chin, and the skin under it."""
    wide = 0.80 + 0.20 * face.jaw
    return [
        *both(limb([(0.0430 * wide, -0.0580, -0.0720), (0.0430 * wide, -0.0520, -0.0960), (0.0360 * wide, -0.0500, -0.1130)], [0.0060, 0.0092, 0.0058], "head", FACE, melt=0.030)),
        limb([(0, -0.0700, -0.1140), (0, -0.0480, -0.1220), (0, -0.0200, -0.1480)], [(0.0060, 0.0100), (0.0050, 0.0120), (0.0050, 0.0080)], ("head", "neck_01"), FACE, melt=0.016),
    ]


# Paint


def beside(points: np.ndarray) -> np.ndarray:
    """A head's own points, those of its right side laid over the left."""
    return points * np.where(points[:, :1] < 0, (-1, 1, 1), 1)


CROW = [[(0.050, -0.066, 0.010 + 0.006 * way), (0.066, -0.046, 0.010 + 0.017 * way)] for way in (-1, 0, 1)]
UNDER_EYES = [[(0.016, -0.080, -0.011), (0.034, -0.080, -0.017), (0.050, -0.066, -0.010)]]
LIP_LINES = [[(across, -0.093, -0.0610), (across * 1.15, -0.090, -0.0500)] for across in (0.003, 0.009, 0.015)]


def face_paint(build: Build, face: Face) -> Paint:
    place, age = build.head, face.age

    def paint(spots: Spots) -> Coat:
        at = face.common(place.own(spots.at))
        left = beside(at)
        x, y, z = left.T
        front = rise(-y, 0.02, 0.06)

        def near(middle: tuple[float, float, float], size: tuple[float, float, float]) -> np.ndarray:
            return rise(np.linalg.norm((left - np.array(middle)) / np.array(size), axis=-1), 1.25, 0.35)

        colour = flesh(spots.at)
        red = np.maximum.reduce([(0.45 + 0.25 * face.full) * near((0.048, -0.070, -0.026), (0.022, 0.030, 0.018)), 0.80 * near((0, -0.114, -0.034 * face.nose), (0.015, 0.024, 0.013)), 0.35 * near((0.084, 0.012, -0.008), (0.016, 0.03, 0.04))])
        colour = mix(colour, FLUSH, red)
        colour = mix(colour, BRUISE, (0.45 + 0.2 * age - 0.2 * face.full) * near(tuple(EYE + (0, -0.010, -0.010)), (0.024, 0.022, 0.019)))
        sunk = near((0.058, -0.052, -0.052), (0.026, 0.030, 0.028))
        colour = mix(colour, GRIME, 0.40 * face.gaunt * sunk)
        colour = dirtied(colour, spots.at, np.clip(0.40 - 0.12 * face.full + 0.25 * rise(z, -0.06, -0.12) + 0.25 * rise(z, 0.05, 0.09), 0, 1))
        soot = rise(np.linalg.norm((left - EYE - (0.002, -0.008, -0.002)) / (0.030, 0.030, 0.0185 * face.eyes), axis=-1) + 0.45 * (cloudy(spots.at, 0.012, 61) - 0.5), 1.05, 0.55)
        runs = rise(np.abs(x - 0.031 - 0.004 * np.sin(z * 160)), 0.0050, 0.0015) * rise(z, -0.050, -0.010) * (z < 0.0) * front
        colour = mix(colour, SOOT, face.soot * np.maximum(soot, 0.75 * runs * cloudy(spots.at, 0.01, 62)))
        arch = 0.004 * face.full
        browed = rise(from_lines(left, [[(0.010, -0.088, 0.0295 + 0.4 * arch), (0.034, -0.088, 0.0375 - 0.003 * age + arch), (0.055, -0.066, 0.0285 + arch)]]) + 0.0016 * (blotches(spots.at, 0.0030, 35) - 0.5), 0.0040 - 0.0016 * face.full, 0.0018 - 0.0008 * face.full)
        colour = mix(colour, STUBBLE * (0.45 + 0.5 * age), 0.80 * browed)
        # The upper lid's lashes.
        lashes = rise(from_lines(left, [[tuple(EYE + face.eyes * np.array(at)) for at in ((-0.0135, -0.0080, -0.0010), (-0.0030, -0.0135, 0.0050), (0.0070, -0.0120, 0.0040), (0.0160, -0.0030, -0.0006))]]), 0.0022, 0.0010)
        colour = mix(colour, SOOT, face.full * lashes)
        # A shaved scalp, its hair growing back.
        scalp = rise(z + 0.55 * y, 0.045, 0.058) * (1 - near((0.082, 0.012, -0.005), (0.020, 0.030, 0.040)))
        scalp = np.maximum(scalp, rise(y, 0.030, 0.050) * rise(z, -0.075, -0.055))
        bristle = rise(blotches(spots.at, 0.0026, 33), 0.35, 0.75)
        colour = mix(colour, STUBBLE, scalp * (0.30 + 0.35 * bristle))
        # The mouth, shut and cracked.
        line = -0.0700 - 0.0016 * rise(x, 0.008, 0.022)
        inside = rise(np.hypot(x / (0.0262 - 0.0025 * face.full), (z - line) / (0.0062 + 0.0036 * face.lips)), 1.05, 0.80) * front
        cracks = rise(np.sin(x * 2 * np.pi / 0.0042 + 2 * np.sin(x * 900)), 0.55, 0.95)
        colour = mix(colour, mix(LIPS, BRUISE, np.full(len(x), 0.45 * age)) * (1 - 0.22 * cracks)[:, None], face.rosy * inside)
        parted = rise(np.abs(z - line), 0.0020, 0.0007) * rise(x, 0.0270 - 0.0025 * face.full, 0.0235 - 0.0025 * face.full) * front
        colour = mix(colour, MOUTH, parted)
        wrinkles = age * wrinkled(left)
        marks = (0.35 - 0.25 * face.full) * rise(from_lines(left, UNDER_EYES), 0.0022, 0.0004) * (1 - 0.5 * age)
        colour = colour * (1 - 0.30 * np.maximum(wrinkles, marks))[:, None]
        relief = 0.00025 * blotches(spots.at, 0.0028, 2) - 0.0014 * wrinkles - 0.0006 * marks - 0.0010 * parted - 0.0004 * inside * cracks
        return Coat(colour, 0.55 - 0.08 * inside + 0.12 * scalp, 0, relief)

    return through(EYE).on(paint, lambda points: face.common(place.own(points))) if face.scar else paint


def wrinkled(left: np.ndarray) -> np.ndarray:
    """An old face's lines: across the brow, by the eyes and round the mouth, 0 to 1."""
    x, y, z = left.T
    wave = z + 0.0030 * np.sin(x * 120) - 0.10 * x
    brow = rise(np.sin(wave * 2 * np.pi / 0.0105), 0.55, 0.95) * rise(z, 0.038, 0.044) * rise(z, 0.080, 0.070) * rise(x, 0.055, 0.040) * (y < -0.03)
    drawn = rise(from_lines(left, [*CROW, *LIP_LINES, *UNDER_EYES]), 0.0020, 0.0004)
    creased = rise(np.sin((z * 1.1 + y * 0.5) * 2 * np.pi / 0.0120 + 3 * x / 0.05), 0.60, 0.98) * rise(z, -0.055, -0.075) * rise(x, 0.030, 0.042) * rise(y, 0.000, -0.030) * 0.12
    return np.clip(np.maximum.reduce([brow, drawn, creased]), 0, 1)


def eye_paint(build: Build, face: Face) -> Paint:
    place, iris = build.head, rgb(face.iris)

    def paint(spots: Spots) -> Coat:
        at = place.own(spots.at)
        way = (beside(at) - EYE) / (EYE_SIZE * face.eyes)
        turn = np.degrees(np.arctan2(np.hypot(way[:, 0] + 0.03, way[:, 2] - 0.02), -way[:, 1]))
        colour = mix(rgb("#ded3bd"), rgb("#b56a5c"), rise(np.abs(way[:, 0]), 0.45, 0.95) * 0.85)
        colour = mix(colour, iris * 0.35, rise(turn, 33, 30))
        colour = mix(colour, iris, rise(turn, 27, 20))
        colour = mix(colour, rgb("#060404"), rise(turn, 12, 9))
        if face.scar:
            colour = blinded(colour, at, rise(turn, 34, 20))
        glint = np.hypot(way[:, 0] - 0.20, way[:, 2] - 0.26)
        return Coat(mix(colour, np.ones(3), 0.9 * rise(glint, 0.15, 0.08) * (way[:, 1] < 0)), 0.12)

    return paint


def inside(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(MOUTH, spots.at.shape), 0.7)


def head(build: Build, face: Face) -> tuple[list[Form], dict[str, Paint]]:
    """A head without its neck, and the paints of both."""
    paint = faded(build, face_paint(build, face))
    return build.head.put([*skull(face), *features(face)]), {SKIN: paint, FACE: paint, "eye": eye_paint(build, face), "inside": inside}
