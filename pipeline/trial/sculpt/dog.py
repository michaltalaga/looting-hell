"""A hound: tan with a dark back, white on its muzzle, chest, feet and the tip of its tail, in a red collar."""
import numpy as np

from figure import Figure, Piece
from forms import Clay, ball, both, facing, hoop, limb
from horns import horns_clay, horns_mesh
from noise import blotches, cloudy, strands
from paint import Coat, Spots, mix, rgb, rise

TAN, TAN_DARK, TAN_LIGHT = rgb("#b9793a"), rgb("#8a5324"), rgb("#d8a565")
BLACK, BROWN, WHITE = rgb("#2c221d"), rgb("#4d3527"), rgb("#ece0cb")
SKIN, TONGUE, NOSE = rgb("#6d3f38"), rgb("#c4626a"), rgb("#1d1817")
LEATHER, BRASS = rgb("#8f1f1c"), rgb("#c99a3c")
EYE = np.array([0.0335, -0.418, 0.757], np.float32)
EYE_SIZE = 0.0135
LID_IN, LID_OUT = (-0.0065, -0.0125, -0.0005), (0.0130, 0.0065, 0.0025)
"""The corners of the left eye from its middle."""
LOOK = np.array([0.70, -0.70, 0.10], np.float32)


def fur(spots: Spots, colour: np.ndarray, long: float) -> Coat:
    """Hair of these colours lying along the grain, `long` metres of it to a lock."""
    fine = strands(spots.at, spots.grain, 0.0032, 0.026)
    locks = strands(spots.at, spots.grain, 0.011, 0.06, seed=3)
    light = 0.80 + 0.26 * fine + 0.20 * (locks - 0.5) + 0.12 * (blotches(spots.at, 0.08, 8) - 0.5)
    return Coat(colour * light[:, None], 0.78, 0.0, long * (0.4 * fine + 0.8 * locks))


def coat(spots: Spots) -> Coat:
    x, y, z = np.abs(spots.at[:, 0]), spots.at[:, 1], spots.at[:, 2]
    ragged = 0.05 * (cloudy(spots.at, 0.05, 4) - 0.5) + 0.03 * (strands(spots.at, spots.grain, 0.012, 0.08, 5) - 0.5)
    colour = mix(TAN, TAN_DARK, rise(cloudy(spots.at, 0.16, 11), 0.45, 0.75) * 0.7)
    colour = mix(colour, TAN_LIGHT, rise(0.44 - z + ragged, -0.02, 0.10) * (y > -0.3) * 0.8)
    # The dark back: a saddle that comes lower at the shoulders than at the loins, and runs on up the neck and along the tail.
    height = 0.575 + 0.03 * np.sin((y - 0.05) * 9) + 0.45 * np.maximum(-0.22 - y, 0) + 0.5 * np.maximum(y - 0.33, 0)
    saddle = rise(z + ragged - height, -0.012, 0.02) * rise(y, -0.36, -0.28)
    colour = mix(colour, mix(BLACK, BROWN, rise(cloudy(spots.at, 0.09, 6), 0.4, 0.7)), saddle)
    colour = mix(colour, WHITE, rise(0.10 - z + 0.5 * ragged, -0.02, 0.01))
    chest = 0.10 - np.hypot(x / 1.0, np.hypot((z - 0.47) / 1.3, (y + 0.32) / 1.5)) + ragged
    colour = mix(colour, WHITE, rise(chest, -0.01, 0.015) * (y > -0.36))
    colour = mix(colour, WHITE, rise(y - 0.53 + ragged, -0.01, 0.02))
    return fur(spots, colour, 0.0016)


def face(spots: Spots) -> Coat:
    x, y, z = np.abs(spots.at[:, 0]), spots.at[:, 1], spots.at[:, 2]
    ragged = 0.03 * (cloudy(spots.at, 0.03, 4) - 0.5)
    colour = mix(TAN, TAN_DARK, rise(z + ragged, 0.755, 0.80) * 0.75)
    muzzle = rise(-0.452 - y + ragged - 0.5 * np.maximum(z - 0.72, 0), -0.012, 0.012)
    blaze = rise(0.014 + ragged - x, -0.006, 0.006) * rise(z, 0.72, 0.74)
    under = rise(0.688 - z + ragged, -0.008, 0.01) * rise(-y, 0.37, 0.42)
    colour = mix(colour, WHITE, np.maximum.reduce([muzzle, blaze, under]))
    from_eye = np.linalg.norm(np.stack([x, y, z], -1) - EYE, axis=-1)
    colour = mix(colour, BLACK, rise(from_eye, 0.0235, 0.0165))
    brow = np.linalg.norm((np.stack([x, y, z], -1) - (0.026, -0.424, 0.783)) / (0.011, 0.012, 0.008), axis=-1)
    colour = mix(colour, TAN_LIGHT, rise(brow, 1.3, 0.8))
    lips = rise(np.abs(z - 0.691 - 0.10 * (y + 0.50)), 0.006, 0.002) * rise(-y, 0.40, 0.43)
    colour = mix(colour, BLACK, lips * 0.9)
    return fur(spots, colour, 0.0007)


def lid(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(rgb("#1c1412"), spots.at.shape), 0.45)


def eye(spots: Spots) -> Coat:
    side = np.where(spots.at[:, :1] < 0, -1, 1) * [1, 0, 0] + [0, 1, 1]
    way = (spots.at * side - EYE) / EYE_SIZE
    turn = np.degrees(np.arccos(np.clip((way * LOOK).sum(-1) / np.maximum(np.linalg.norm(way, axis=-1), 1e-6), -1, 1)))
    colour = mix(rgb("#b87328"), rgb("#6a3510"), rise(turn, 34, 54))
    colour = mix(colour, rgb("#070505"), rise(turn, 34, 28))
    colour = mix(colour, rgb("#1d1310"), rise(turn, 52, 58))
    glint = np.linalg.norm(way - np.array([0.52, -0.66, 0.54]), axis=-1)
    colour = mix(colour, np.ones(3), rise(glint, 0.25, 0.15))
    return Coat(colour, 0.15)


def ear_inside(spots: Spots) -> Coat:
    return fur(spots, mix(SKIN, TAN_DARK, cloudy(spots.at, 0.02)), 0.0005)


def nose(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(NOSE, spots.at.shape) * (0.8 + 0.5 * blotches(spots.at, 0.004))[:, None], 0.32, 0, 0.0005 * blotches(spots.at, 0.003))


def mouth(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(SKIN * 0.8, spots.at.shape) * (0.75 + 0.5 * blotches(spots.at, 0.012))[:, None], 0.4)


def tongue(spots: Spots) -> Coat:
    furrow = rise(np.abs(spots.at[:, 0]), 0.0045, 0.0)
    return Coat(TONGUE * (1.0 - 0.3 * furrow + 0.12 * blotches(spots.at, 0.005))[:, None], 0.35, 0, -0.001 * furrow)


def tooth(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(rgb("#efe5cd"), spots.at.shape), 0.35)


def claw(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(rgb("#2f2722"), spots.at.shape), 0.4)


def leather(spots: Spots) -> Coat:
    worn = cloudy(spots.at, 0.02, 2)
    return Coat(LEATHER * (0.65 + 0.6 * worn)[:, None], 0.55, 0, 0.0008 * worn)


def brass(spots: Spots) -> Coat:
    return Coat(BRASS * (0.8 + 0.35 * cloudy(spots.at, 0.01))[:, None], 0.32, 1.0)


def trunk() -> list:
    back = (0, 1, -0.25)
    return [
        ball((0, -0.10, 0.515), (0.098, 0.205, 0.138), ("chest", "spine"), "coat", facing((0, 1, 0.10)), grain=back),
        limb([(0, -0.16, 0.545), (0, 0.02, 0.545), (0, 0.17, 0.55), (0, 0.30, 0.545)], [(0.088, 0.098), (0.080, 0.088), (0.068, 0.072), (0.070, 0.070)], ("chest", "spine", "hips"), "coat", melt=0.06, grain=back),
        ball((0, -0.255, 0.485), (0.066, 0.075, 0.095), "chest", "coat", melt=0.05, grain=(0, 0.4, -1)),
        ball((0, 0.285, 0.520), (0.080, 0.085, 0.080), "hips", "coat", melt=0.05, grain=(0, 0.6, -0.6)),
        limb([(0, -0.18, 0.555), (0, -0.265, 0.625), (0, -0.325, 0.705)], [(0.076, 0.098), (0.058, 0.078), (0.050, 0.060)], ("chest", "neck"), "coat", melt=0.05, grain=(0, 0.6, -0.8)),
        limb([(0, 0.335, 0.560), (0, 0.41, 0.578), (0, 0.49, 0.622), (0, 0.555, 0.672), (0, 0.612, 0.728)], [0.036, 0.031, 0.034, 0.027, 0.006], ("hips", "tail_1", "tail_2"), "coat", melt=0.03, grain=(0, 1, 0.6)),
    ]


def legs() -> list:
    down = (0, 0, -1)
    fore = both(
        ball((0.074, -0.175, 0.500), (0.040, 0.068, 0.115), "chest", "coat", facing((0, 1, 0.35)), melt=0.045, grain=(0, 0.5, -1)),
        limb([(0.083, -0.185, 0.440), (0.088, -0.165, 0.350), (0.088, -0.140, 0.265)], [(0.040, 0.058), (0.034, 0.046), (0.026, 0.032)], ("foreleg_up_L",), "coat", melt=0.045, grain=down),
        limb([(0.088, -0.138, 0.270), (0.088, -0.165, 0.190), (0.088, -0.197, 0.098), (0.088, -0.208, 0.060)], [(0.026, 0.032), (0.021, 0.025), (0.019, 0.021), (0.021, 0.022)], ("foreleg_low_L",), "coat", melt=0.02, grain=down),
        ball((0.088, -0.120, 0.278), (0.016, 0.017, 0.022), "foreleg_low_L", "coat", melt=0.02, grain=down),
    )
    hind = both(
        ball((0.066, 0.262, 0.440), (0.048, 0.092, 0.120), ("hips", "thigh_L"), "coat", facing((0, 1, 0.45)), melt=0.045, grain=(0, 0.2, -1)),
        limb([(0.082, 0.265, 0.440), (0.090, 0.225, 0.350), (0.090, 0.203, 0.292)], [(0.040, 0.075), (0.034, 0.050), (0.027, 0.034)], ("thigh_L",), "coat", melt=0.04, grain=down),
        limb([(0.090, 0.203, 0.292), (0.090, 0.268, 0.228), (0.090, 0.340, 0.158)], [(0.027, 0.036), (0.022, 0.031), (0.014, 0.018)], ("shin_L",), "coat", melt=0.025, grain=(0, 0.7, -0.7)),
        limb([(0.090, 0.352, 0.166), (0.090, 0.330, 0.105), (0.090, 0.300, 0.045)], [(0.015, 0.021), (0.015, 0.017), (0.018, 0.020)], ("foot_L",), "coat", melt=0.014, grain=down),
    )
    return [*fore, *hind, *paws(-0.232, "forepaw_L"), *paws(0.270, "foot_L")]


TOES = [(-0.021, 0.006), (-0.008, -0.006), (0.008, -0.006), (0.021, 0.006)]


def paws(ahead: float, bone: str) -> list:
    """A pair of paws, four toes to each."""
    pad = ball((0.089, ahead + 0.008, 0.030), (0.029, 0.036, 0.026), bone, "coat", melt=0.018, grain=(0, -1, -0.4))
    toes = [ball((0.089 + side, ahead - 0.030 + back, 0.019), (0.0105, 0.023, 0.0175), bone, "coat", melt=0.007, grain=(0, -1, -0.4)) for side, back in TOES]
    return both(pad, *toes)


def claws() -> Piece:
    lines, bones = [], []
    for ahead, bone in ((-0.232, "forepaw"), (0.270, "foot")):
        for side, name in ((1, "L"), (-1, "R")):
            for across, back in TOES:
                at = np.array([side * (0.089 + across), ahead - 0.046 + back, 0.020])
                lines.append([at, at + (0, -0.010, -0.003), at + (0, -0.017, -0.014)])
                bones.append(f"{bone}_{name}")
    return Piece(horns_clay(lines, [0.0052] * len(lines), bones, "claw"), "Dog_Body", ready=horns_mesh(lines, [0.0052] * len(lines), sides=4, rings=2))


def head() -> list:
    return [*skull(), *ears()]


def skull() -> list:
    """Its head without the ears."""
    back = (0, 1, 0.1)
    return [
        ball((0, -0.362, 0.752), (0.056, 0.076, 0.052), "head", "face", facing((0, 1, 0.12)), melt=0.035, grain=back),
        limb([(0, -0.415, 0.738), (0, -0.475, 0.719), (0, -0.535, 0.708)], [(0.040, 0.036), (0.029, 0.026), (0.021, 0.019)], "head", "face", melt=0.026, grain=back),
        *both(
            ball((0.036, -0.360, 0.715), (0.025, 0.045, 0.034), "head", "face", melt=0.02, grain=back),
            ball((0.013, -0.510, 0.698), (0.013, 0.036, 0.015), "head", "face", melt=0.010, grain=back),
            limb([(0.018, -0.436, 0.768), (0.034, -0.418, 0.776), (0.047, -0.395, 0.770)], [0.0075, 0.0095, 0.007], "head", "face", melt=0.018, grain=back),
        ),
        # The roof of the mouth, which the jaw opens on.
        limb([(0, -0.405, 0.690), (0, -0.530, 0.684)], [(0.021, 0.006), (0.011, 0.005)], "head", "mouth", melt=0.0, cut=True),
        *both(
            ball(EYE + (0.003, -0.003, 0), 0.0146, "head", "lid", melt=0.004, cut=True),
            ball(EYE, EYE_SIZE, "head", "eye"),
            limb([EYE + LID_IN, EYE + (0.0065, -0.0065, 0.0105), EYE + LID_OUT], [0.0030, 0.0046, 0.0030], "head", "lid", melt=0.005, grain=back),
            limb([EYE + LID_IN, EYE + (0.0080, -0.0080, -0.0095), EYE + LID_OUT], [0.0028, 0.0036, 0.0028], "head", "lid", melt=0.005, grain=back),
        ),
        ball((0, -0.550, 0.716), (0.0165, 0.013, 0.0125), "head", "nose", melt=0.005),
        *both(ball((0.0085, -0.562, 0.714), (0.0035, 0.006, 0.0040), "head", "nose", cut=True, melt=0.002)),
    ]


def ears() -> list:
    """Pricked ears, their fronts hollow and their tips tipping forward."""
    outer = limb([(0.036, -0.338, 0.782), (0.052, -0.334, 0.818), (0.063, -0.344, 0.850), (0.069, -0.366, 0.868)], [(0.030, 0.015), (0.029, 0.012), (0.020, 0.009), (0.006, 0.005)], "ear_L", "coat_dark", wide=(1, 0.35, -0.4), melt=0.018)
    hollow = limb([(0.043, -0.353, 0.800), (0.055, -0.348, 0.822), (0.062, -0.356, 0.842)], [(0.014, 0.009), (0.017, 0.010), (0.009, 0.006)], "ear_L", "ear_inside", wide=(1, 0.35, -0.4), melt=0.008, cut=True)
    return both(outer, hollow)


def coat_dark(spots: Spots) -> Coat:
    return fur(spots, mix(BLACK, TAN_DARK, rise(0.80 - spots.at[:, 2], -0.02, 0.02)), 0.0007)


def jaw() -> list:
    return [
        limb([(0, -0.385, 0.700), (0, -0.450, 0.689), (0, -0.522, 0.686)], [(0.032, 0.015), (0.021, 0.012), (0.0125, 0.009)], "jaw", "face", grain=(0, 1, 0.1)),
        limb([(0, -0.400, 0.707), (0, -0.515, 0.696)], [(0.022, 0.008), (0.009, 0.006)], "jaw", "mouth", cut=True, melt=0.003),
        limb([(0, -0.410, 0.697), (0, -0.460, 0.697), (0, -0.505, 0.695)], [(0.013, 0.0055), (0.012, 0.005), (0.007, 0.004)], "jaw", "tongue"),
    ]


def teeth() -> Piece:
    """Two long teeth and a row of small ones a side, above and below."""
    lines, thick, bones = [], [], []
    for side in (1, -1):
        rows = [("head", 0.692, -1, 0.0125, 0.015, -0.514), ("jaw", 0.690, 1, 0.0095, 0.013, -0.503)]
        for bone, root, way, across, long, ahead in rows:
            lines.append([(side * across, ahead, root), (side * across, ahead - 0.003, root + way * long * 0.5), (side * across, ahead, root + way * long)])
            thick.append(0.0036)
            bones.append(bone)
            for step in range(4):
                at = np.array([side * (across + 0.002 + 0.002 * step), ahead + 0.014 + 0.014 * step, root])
                lines.append([at, at + (0, 0, way * 0.0075)])
                thick.append(0.0042)
                bones.append(bone)
    return Piece(horns_clay(lines, thick, bones, "tooth"), "Dog_Body", ready=horns_mesh(lines, thick, sides=4, rings=1), fineness=2)


COLLAR = (0.0615, 0.0800)
"""Half the collar's width and height."""


def collar() -> list:
    strap = hoop((0, -0.262, 0.622), (0, -0.62, 0.78), COLLAR, 0.009, 0.030, "neck", "leather")
    tag = ball((0, -0.345, 0.560), (0.0135, 0.004, 0.0165), "neck", "brass")
    loop = ball((0, -0.337, 0.578), (0.007, 0.006, 0.007), "neck", "brass")
    return [strap, loop, tag]


def attention(points: np.ndarray) -> np.ndarray:
    head = rise(points[:, 1], -0.30, -0.36) * rise(points[:, 2], 0.62, 0.67)
    feet = rise(points[:, 2], 0.09, 0.05)
    return 1 + 1.3 * head + 0.35 * feet


def figure() -> Figure:
    paints = {"coat": coat, "face": face, "eye": eye, "lid": lid, "nose": nose, "mouth": mouth, "tongue": tongue, "tooth": tooth, "claw": claw, "leather": leather, "brass": brass, "ear_inside": ear_inside, "coat_dark": coat_dark}
    pieces = [
        Piece(Clay([*trunk(), *legs(), *head()]), "Dog_Body", 0.0032, 6600),
        Piece(Clay(jaw()), "Dog_Body", 0.0022, 420),
        Piece(Clay(collar()), "Dog_Body", 0.0028, 420),
        teeth(),
        claws(),
    ]
    return Figure(pieces, paints, attention=attention, size=0.6)
