"""A man with three arms: ginger, his hair in a topknot, in a green tunic, tall boots and steel shoulder plates, a round shield on his left arm."""
import numpy as np

from fist import fist, grip_middle
from figure import Figure, Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, shaped, slab, trimmed, unit
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise
from round_shield import boards, round_shield
from worn import LEATHER_DARK, brass, leather, steel, strap

SKIN, SKIN_RED, SKIN_DARK = rgb("#d99e78"), rgb("#c06a50"), rgb("#9a5f45")
LIPS, MOUTH = rgb("#a8574a"), rgb("#3a1714")
GINGER, GINGER_DARK, GINGER_LIGHT = rgb("#a34d20"), rgb("#56240f"), rgb("#d99a5c")
GREEN, GREEN_DARK, GREEN_LIGHT = rgb("#3d6b54"), rgb("#234439"), rgb("#6d957a")
YELLOW, OXBLOOD = rgb("#d9a83c"), rgb("#7c2620")
WOOL, WOOL_DARK, PATCH = rgb("#6b4c34"), rgb("#3f2b1e"), rgb("#8a7048")
SOLE = rgb("#241812")

EYE = np.array([0.0315, -0.0685, 1.6480], np.float32)
EYE_SIZE = 0.0128
KNOT = np.array([0, 0.066, 1.774], np.float32)
"""Where his hair is tied."""
LEFT_ARM = np.array([(0.245, 0, 1.385), (0.463, 0, 1.202), (0.643, 0, 1.051)], np.float32)
RIGHT_ARM = np.array([(-0.245, 0, 1.385), (-0.515, -0.019, 1.297), (-0.691, -0.163, 1.237)], np.float32)
THIRD_ARM = np.array([(-0.215, -0.015, 1.215), (-0.274, -0.015, 0.977), (-0.318, -0.015, 0.790)], np.float32)
"""Each arm's shoulder, elbow and wrist."""
SHIELD_AT, SHIELD_WAY = np.array([0.625, 0, 1.184], np.float32), unit((0.643, 0, 0.766))
BELT_AT, HEM_AT = 0.985, 0.700


# Skin and hair


def skin(spots: Spots) -> Coat:
    at = spots.at
    colour = mix(SKIN, SKIN_RED, 0.35 * rise(cloudy(at, 0.05, 3), 0.45, 0.8))
    return Coat(colour * (0.90 + 0.18 * cloudy(at, 0.012, 5))[:, None], 0.58, 0, 0.0005 * blotches(at, 0.004))


def face(spots: Spots) -> Coat:
    at = spots.at * np.where(spots.at[:, :1] < 0, -1, 1) ** np.array([1, 0, 0])
    x, y, z = at.T
    front = rise(-y, 0.03, 0.07)

    def near(middle: tuple[float, float, float], size: tuple[float, float, float]) -> np.ndarray:
        return rise(np.linalg.norm((at - np.array(middle)) / np.array(size), axis=-1), 1.2, 0.4)

    red = np.maximum.reduce([0.65 * near((0.046, -0.070, 1.612), (0.022, 0.030, 0.018)), 0.75 * near((0, -0.120, 1.606), (0.015, 0.016, 0.013)), 0.6 * near((0.084, 0.012, 1.632), (0.016, 0.03, 0.04))])
    colour = mix(SKIN, SKIN_RED, red + 0.18 * cloudy(at, 0.03, 3))
    colour = mix(colour, SKIN_DARK, 0.50 * near(tuple(EYE + (0, -0.010, -0.004)), (0.021, 0.020, 0.016)))
    colour = mix(colour, SKIN_DARK, 0.45 * rise(z, 1.615, 1.565) * rise(x, 0.030, 0.050) * front)
    colour = mix(colour, SKIN_DARK * 0.8, 0.8 * near((0.0885, 0.006, 1.638), (0.012, 0.010, 0.019)))
    freckles = rise(blotches(spots.at, 0.0042, 9), 0.74, 0.88) * rise(cloudy(spots.at, 0.03, 4), 0.35, 0.6) * front * rise(z, 1.590, 1.605) * rise(z, 1.665, 1.640)
    colour = mix(colour, rgb("#a5633c"), 0.45 * freckles)
    lip_line = 1.5715 - 0.0025 * np.cos(x / 0.024 * np.pi)
    inside_lips = rise(np.hypot(x / 0.0265, (z - 1.5710) / 0.0105), 1.05, 0.85) * front
    colour = mix(colour, LIPS, 0.85 * inside_lips)
    colour = mix(colour, MOUTH, rise(np.abs(z - lip_line), 0.0019, 0.0007) * rise(x, 0.0275, 0.024) * front)
    scar = rise(np.abs(x - 0.044 - 0.35 * (z - 1.63)), 0.0016, 0.0006) * rise(np.abs(z - 1.627), 0.030, 0.022) * (spots.at[:, 0] > 0) * front
    colour = mix(colour, rgb("#edc4aa"), 0.8 * scar)
    pores = blotches(spots.at, 0.0028, 2)
    return Coat(colour * (0.93 + 0.12 * cloudy(spots.at, 0.01, 5))[:, None], 0.56 - 0.06 * inside_lips, 0, 0.0003 * pores - 0.0008 * scar)


def eye(spots: Spots) -> Coat:
    way = (spots.at * np.where(spots.at[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]) - EYE) / EYE_SIZE
    turn = np.degrees(np.arctan2(np.hypot(way[:, 0] + 0.03, way[:, 2] - 0.02), -way[:, 1]))
    colour = mix(rgb("#e9e0d4"), rgb("#c98f7e"), rise(np.abs(way[:, 0]), 0.60, 0.95) * 0.7)
    colour = mix(colour, rgb("#33533f"), rise(turn, 34, 31))
    colour = mix(colour, rgb("#6f9c62"), rise(turn, 28, 20))
    colour = mix(colour, rgb("#080606"), rise(turn, 15, 12))
    glint = np.hypot(way[:, 0] - 0.20, way[:, 2] - 0.26)
    return Coat(mix(colour, np.ones(3), rise(glint, 0.15, 0.08) * (way[:, 1] < 0)), 0.14)


def hair(spots: Spots) -> Coat:
    fine, locks = strands(spots.at, spots.grain, 0.0024, 0.03), strands(spots.at, spots.grain, 0.0085, 0.07, 3)
    colour = mix(GINGER_DARK, GINGER, rise(locks, 0.10, 0.50))
    colour = mix(colour, GINGER_LIGHT, 0.6 * rise(locks, 0.62, 0.95) + 0.25 * rise(fine, 0.7, 1.0))
    return Coat(colour * (0.82 + 0.30 * fine)[:, None], 0.60, 0, 0.0011 * fine + 0.0030 * locks)


def skull() -> list[Form]:
    return [
        limb([(0, 0.040, 1.375), (0, 0.032, 1.470), (0, 0.016, 1.570)], [(0.068, 0.062), (0.057, 0.058), (0.055, 0.062)], ("chest", "neck", "head"), "skin"),
        ball((0, 0.012, 1.672), (0.077, 0.098, 0.090), "head", "face", melt=0.02),
        ball((0, -0.026, 1.606), (0.062, 0.066, 0.082), "head", "face", melt=0.030),
        *both(
            limb([(0.026, 0.040, 1.500), (0.095, 0.040, 1.440), (0.170, 0.030, 1.415)], [0.040, 0.036, 0.030], ("neck", "chest"), "skin", melt=0.04),
            limb([(0.056, 0.018, 1.585), (0.040, -0.004, 1.500), (0.015, -0.030, 1.420)], [0.013, 0.012, 0.010], ("head", "neck", "chest"), "skin", melt=0.018),
            limb([(0.020, -0.034, 1.408), (0.085, -0.028, 1.425), (0.160, 0.005, 1.428)], [0.011, 0.010, 0.011], "chest", "skin", melt=0.018),
            limb([(0.063, 0.004, 1.605), (0.058, -0.012, 1.560), (0.034, -0.066, 1.533), (0, -0.088, 1.528)], [0.016, 0.017, 0.017, 0.017], "head", "face", melt=0.024),
            ball((0.043, -0.054, 1.624), (0.022, 0.021, 0.014), "head", "face", facing((0.5, -0.8, 0.1)), melt=0.028),
        ),
        ball((0, -0.018, 1.385), (0.110, 0.055, 0.055), "chest", "skin", melt=0.045),
        ball((0, -0.034, 1.482), (0.010, 0.012, 0.014), "neck", "skin", melt=0.016),
        ball((0, -0.092, 1.534), (0.020, 0.015, 0.016), "head", "face", melt=0.016),
    ]


def features() -> list[Form]:
    nose = [
        limb([(0, -0.086, 1.668), (0, -0.099, 1.640), (0, -0.111, 1.612)], [(0.0085, 0.010), (0.0100, 0.012), (0.0115, 0.012)], "head", "face", melt=0.013),
        ball((0, -0.1125, 1.6085), (0.0125, 0.0120, 0.0108), "head", "face", melt=0.008),
        *both(ball((0.0125, -0.1040, 1.6035), (0.0080, 0.0115, 0.0080), "head", "face", melt=0.006), ball((0.0062, -0.1085, 1.5975), (0.0036, 0.0055, 0.0040), "head", "mouth", melt=0.002, cut=True)),
    ]
    eyes = both(
        ball((0.0320, -0.0950, 1.6480), (0.0200, 0.0220, 0.0125), "head", "face", melt=0.014, cut=True),
        limb([(0.008, -0.0850, 1.6690), (0.030, -0.0845, 1.6755), (0.055, -0.0620, 1.6650)], [0.0085, 0.0095, 0.0080], "head", "face", melt=0.016),
        ball(EYE, EYE_SIZE, "head", "eye"),
        limb([EYE + (-0.0140, -0.0065, -0.0020), EYE + (-0.0030, -0.0115, 0.0066), EYE + (0.0070, -0.0098, 0.0060), EYE + (0.0150, -0.0020, -0.0010)], [0.0022, 0.0038, 0.0038, 0.0022], "head", "face", melt=0.004),
        limb([EYE + (-0.0140, -0.0065, -0.0025), EYE + (0.0010, -0.0100, -0.0088), EYE + (0.0150, -0.0020, -0.0015)], [0.0020, 0.0030, 0.0020], "head", "face", melt=0.008),
    )
    lips = [
        ball((0, -0.0840, 1.5700), (0.0290, 0.0130, 0.0190), "head", "face", melt=0.010),
        limb([(-0.024, -0.0845, 1.5730), (0, -0.0940, 1.5765), (0.024, -0.0845, 1.5730)], [0.0035, 0.0060, 0.0035], "head", "face", melt=0.005),
        limb([(-0.021, -0.0850, 1.5680), (0, -0.0950, 1.5640), (0.021, -0.0850, 1.5680)], [0.0035, 0.0074, 0.0035], "head", "face", melt=0.003),
    ]
    ears = both(
        ball((0.0815, 0.0160, 1.6350), (0.0080, 0.0185, 0.0310), "head", "face", facing((0.45, 1, 0.12)), melt=0.006),
        ball((0.0885, 0.0110, 1.6380), (0.0060, 0.0100, 0.0190), "head", "face", facing((0.45, 1, 0.12)), melt=0.006, cut=True),
    )
    return [*nose, *eyes, *lips, *ears]


HAIRLINE = np.array([(0.0, 1.727), (0.40, 1.731), (0.85, 1.712), (1.10, 1.674), (1.28, 1.630), (1.42, 1.618), (1.60, 1.668), (1.95, 1.660), (2.35, 1.600), (np.pi, 1.572)])
"""How low his hair comes, by the way round the head from its front, in radians."""


def to_knot(points: np.ndarray) -> np.ndarray:
    """Hair is combed to where it is tied."""
    ways = KNOT - points
    return ways / np.maximum(np.linalg.norm(ways, axis=-1, keepdims=True), 1e-6)


def hair_on_head() -> list[Form]:
    cap = ball((0, 0.016, 1.676), (0.0835, 0.1035, 0.0945), "head", "hair", grain=to_knot)

    def combed(points: np.ndarray) -> np.ndarray:
        round_head = np.arctan2(np.abs(points[:, 0]), -(points[:, 1] - 0.010))
        line = np.interp(round_head, HAIRLINE[:, 0], HAIRLINE[:, 1]) + 0.002 * np.sin(points[:, 0] * 330)
        locks = 0.0016 * np.sin(np.arctan2(points[:, 0] - KNOT[0], points[:, 1] - KNOT[1] + 0.05) * 17)
        # It lies flat at the hairline and stands off the head further up.
        flat = 0.0085 * rise(points[:, 2] - line, 0.040, 0.0)
        return np.maximum(cap.distance(points) - locks + flat, (line - points[:, 2]) * 0.75)

    bun = shaped(ball(KNOT + (0, 0.008, 0.026), (0.034, 0.036, 0.029), "head", "hair", grain=lambda points: np.cross(points - KNOT, (0.5, 0.2, 1.0)), melt=0.004), lambda points: 0.0025 * np.sin(points[:, 2] * 420 + points[:, 0] * 160), 0.003)
    wisp = limb([KNOT + (0, 0.030, 0.034), KNOT + (0.004, 0.052, 0.040), KNOT + (0.006, 0.066, 0.024)], [0.013, 0.010, 0.002], "head", "hair", melt=0.008)
    tie = hoop(KNOT + (0, 0.001, 0.002), (0, 0.2, 1), (0.0235, 0.0235), 0.007, 0.012, "head", "strap", up=(0, 1, 0))
    neck = limb([KNOT - (0, 0.008, 0.016), KNOT + (0, 0.002, 0.014)], [0.030, 0.022], "head", "hair", melt=0.018, grain=(0, 0.2, 1))
    return [cap.but(distance=combed), neck, bun, wisp, tie]


def beard() -> list[Form]:
    def waved(form: Form) -> Form:
        return shaped(form, lambda points: 0.0024 * np.sin(points[:, 0] * 560 + 9 * np.sin(points[:, 2] * 60)), 0.003)

    down = (0, -0.1, -1)
    return [
        *both(
            limb([(0.0765, 0.002, 1.664), (0.0755, -0.006, 1.628), (0.0690, -0.022, 1.585), (0.0530, -0.054, 1.546), (0.0200, -0.090, 1.522)], [(0.0030, 0.008), (0.0070, 0.014), (0.0115, 0.020), (0.0165, 0.022), (0.0190, 0.020)], "head", "hair", wide=(1, -0.3, 0), melt=0.008, grain=(0, -0.5, -1)),
            limb([(0.0015, -0.1005, 1.5895), (0.0180, -0.0945, 1.5860), (0.0330, -0.0800, 1.5700), (0.0410, -0.0730, 1.5450)], [0.0064, 0.0084, 0.0082, 0.0060], "head", "hair", melt=0.007),
            limb([(0.0100, -0.0915, 1.6690), (0.0300, -0.0920, 1.6765), (0.0540, -0.0705, 1.6700)], [(0.0052, 0.0042), (0.0056, 0.0046), (0.0030, 0.0030)], "head", "hair", wide=(0, 0, 1), melt=0.005),
        ),
        ball((0, -0.0950, 1.5520), (0.0110, 0.0080, 0.0080), "head", "hair", melt=0.005, grain=down),
        waved(limb([(0, -0.088, 1.538), (0, -0.106, 1.505), (0, -0.108, 1.468), (0, -0.102, 1.448)], [(0.038, 0.020), (0.034, 0.022), (0.021, 0.017), (0.011, 0.011)], "head", "hair", melt=0.012, grain=down)),
        waved(limb([(0, -0.102, 1.446), (0, -0.099, 1.425), (0, -0.094, 1.402)], [0.011, 0.015, 0.002], "head", "hair", grain=down)),
        hoop((0, -0.102, 1.447), (0, 0.15, 1), (0.0125, 0.0125), 0.006, 0.011, "head", "brass", up=(0, 1, 0)),
    ]


# Arms


def arm(line: np.ndarray, side: str, blade: tuple[float, float, float], left: bool = False) -> list[Form]:
    """A bare arm from the middle of its upper half, its hand closed round a grip that runs along `blade`."""
    shoulder, elbow, wrist = line
    upper, lower = elbow - shoulder, wrist - elbow
    names = (f"upper_arm_{side}", f"forearm_{side}", f"hand_{side}")
    bare = limb(
        [shoulder + 0.35 * upper, shoulder + 0.62 * upper, elbow, elbow + 0.28 * lower, elbow + 0.70 * lower, wrist],
        [0.047, 0.050, 0.039, 0.0445, 0.034, (0.0275, 0.0235)],
        names,
        "skin",
        wide=blade,
        melt=0.02,
    )
    return [bare, *fist(wrist, unit(lower), unit(blade), f"hand_{side}", "skin", left)]


GRIPS = {"L": (0, -1, 0), "R": (0.588, -0.790, 0.173), "R2": (0, -1, 0)}
"""Which way what each hand holds runs, past the thumb."""


def bracer(line: np.ndarray, side: str) -> Form:
    elbow, wrist = line[1], line[2]
    along = wrist - elbow
    start, end = elbow + 0.40 * along, elbow + 0.93 * along
    tube = limb([elbow + 0.34 * along, elbow + 0.72 * along, wrist], [0.0490, 0.0415, 0.0350], f"forearm_{side}", f"bracer_{side}", wide=GRIPS[side])
    return trimmed(trimmed(tube, end, along), start, -along)


def bracer_paint(line: np.ndarray) -> Paint:
    elbow, along = line[1], unit(line[2] - line[1])
    long = float(np.linalg.norm(line[2] - line[1]))

    def paint(spots: Spots) -> Coat:
        share = (spots.at - elbow) @ along / long
        coat = leather(spots)
        edge = np.maximum(rise(share, 0.455, 0.435), rise(share, 0.880, 0.900))
        strap = np.maximum(rise(np.abs(share - 0.55), 0.040, 0.030), rise(np.abs(share - 0.78), 0.040, 0.030))
        colour = mix(coat.colour, LEATHER_DARK, 0.75 * np.maximum(edge, strap))
        return Coat(colour, 0.55, 0, coat.relief + 0.0025 * np.maximum(edge, strap))

    return paint


# Clothes


def cloth(spots: Spots, colour: np.ndarray, dark: np.ndarray, light: np.ndarray) -> Coat:
    """Worn wool: a fine weave, faded and dirty in patches."""
    at = spots.at
    weave = 0.5 + 0.25 * np.sin(at[:, 2] * 1500) * np.sin((at[:, 0] + at[:, 1]) * 1500)
    faded = cloudy(at, 0.11, 21)
    shown = mix(mix(colour, dark, 0.7 * rise(faded, 0.55, 0.25)), light, 0.45 * rise(faded, 0.55, 0.85))
    fibres = blotches(at, 0.0035, 4)
    creases = cloudy(at * [1, 1, 0.45], 0.045, 14)
    return Coat(shown * (0.80 + 0.16 * weave + 0.14 * fibres + 0.12 * creases)[:, None], 0.92, 0, 0.0006 * weave + 0.0030 * creases)


def braid(coat: Coat, along: np.ndarray, across: np.ndarray) -> Coat:
    """Sews a yellow braid with red diamonds on: `across` runs from 0 to 1 over its width, and `along` counts its diamonds."""
    on = rise(across, 0.0, 0.06) * rise(across, 1.0, 0.94)
    diamond = np.abs((along % 1) - 0.5) * 2 + np.abs(across - 0.5) * 2.6
    colour = mix(YELLOW, OXBLOOD, rise(diamond, 0.95, 0.80))
    colour = mix(colour, YELLOW, rise(diamond, 0.45, 0.30))
    colour = mix(colour, GREEN_DARK, np.maximum(rise(across, 0.16, 0.10), rise(across, 0.84, 0.90)))
    threads = 0.88 + 0.12 * np.sin(along * 2 * np.pi * 9)
    return Coat(mix(coat.colour, colour * threads[:, None], on), 0.85, 0, coat.relief + 0.0020 * on)


def tunic(spots: Spots) -> Coat:
    at = spots.at
    coat = cloth(spots, GREEN, GREEN_DARK, GREEN_LIGHT)
    coat.colour = mix(coat.colour, WOOL_DARK, 0.45 * rise(at[:, 2] + 0.06 * (cloudy(at, 0.05, 31) - 0.5), 0.80, 0.70))
    turn = np.arctan2(at[:, 0], -at[:, 1])
    coat = braid(coat, turn * 40 / (2 * np.pi), (at[:, 2] - HEM_AT - 0.008) / 0.040)
    return neck_edge(coat, at)


def neck_edge(coat: Coat, at: np.ndarray) -> Coat:
    edge = neckline(at)
    along = np.where(at[:, 1] < 0, at[:, 2] * 45, at[:, 0] * 45)
    return braid(coat, along, (edge - 0.002) / 0.022)


def sleeve_paint(line: np.ndarray, share: float) -> Paint:
    end, way = line[0] + share * (line[1] - line[0]), unit(line[1] - line[0])
    side = unit(np.cross(way, (0, 1, 0.01)))
    other = np.cross(way, side)

    def paint(spots: Spots) -> Coat:
        from_end = (end - spots.at) @ way
        own = spots.at - end
        turn = np.arctan2(own @ side, own @ other)
        return braid(cloth(spots, GREEN, GREEN_DARK, GREEN_LIGHT), turn * 12 / (2 * np.pi), (from_end - 0.005) / 0.028)

    return paint


def neckline(points: np.ndarray) -> np.ndarray:
    """How far each point is from the opening at the neck, less than 0 inside it: a round hole with a slit down the front."""
    x, y, z = points.T
    hole = np.hypot(x / 1.05, (y - 0.022) / 0.95) - 0.082
    slit = np.maximum(np.abs(x) - 0.60 * np.maximum(z - 1.300, 0), y) * 0.86
    return np.minimum(hole + 0.6 * np.maximum(1.40 - z, 0), slit)


def torso() -> list[Form]:
    names = ("hips", "spine", "chest")

    def draped(points: np.ndarray) -> np.ndarray:
        """Folds that hang from the shoulders and gather over the belt."""
        turn = np.arctan2(points[:, 0], -points[:, 1])
        gather = rise(points[:, 2], 1.16, 1.02)
        return 0.0050 * gather * np.sin(turn * 15 + 2.0 * np.sin(turn * 3)) + 0.010 * (cloudy(points * [1, 1, 0.4], 0.075, 17) - 0.5)

    forms = [
        ball((0, 0.024, 1.255), (0.176, 0.116, 0.180), "chest", "tunic"),
        limb([(0, 0.024, 1.200), (0, 0.020, 1.090), (0, 0.020, 1.040), (0, 0.020, 1.005), (0, 0.020, 0.975)], [(0.166, 0.116), (0.158, 0.114), (0.163, 0.122), (0.146, 0.107), (0.144, 0.105)], names, "tunic", melt=0.05),
        *both(
            ball((0.076, -0.052, 1.305), (0.078, 0.040, 0.060), "chest", "tunic", melt=0.05),
            limb([(0.055, 0.032, 1.432), (0.145, 0.020, 1.408), (0.230, 0.004, 1.378)], [(0.050, 0.044), (0.062, 0.054), (0.062, 0.062)], "chest", "tunic", melt=0.05, wide=(0, 1, 0)),
            ball((0.090, 0.095, 1.320), (0.075, 0.036, 0.085), "chest", "tunic", melt=0.05),
        ),
    ]
    return [shaped(form, draped, 0.012) for form in forms]


def sleeve(line: np.ndarray, side: str, share: float) -> Form:
    shoulder, elbow = line[0], line[1]
    along = elbow - shoulder
    end = shoulder + share * along
    tube = limb([shoulder, shoulder + 0.5 * share * along, shoulder + (share + 0.06) * along], [0.066, 0.064, 0.065], ("chest", f"upper_arm_{side}"), f"sleeve_{side}", melt=0.045)
    creased = shaped(tube, lambda points: 0.010 * (cloudy(points, 0.05, 40) - 0.5) + 0.0014 * np.sin(((points - shoulder) @ unit(along)) * 210), 0.007)
    held = float(np.linalg.norm(along))

    def follow(points: np.ndarray) -> np.ndarray:
        own = rise((points - shoulder) @ unit(along) / held, -0.12, 0.30)
        return np.stack([1 - own, own], -1)

    return trimmed(creased, end, along).but(follow=follow)


SKIRT = np.array([(0.690, 0.205, 0.168), (0.780, 0.192, 0.156), (0.880, 0.172, 0.134), (0.960, 0.152, 0.112), (1.000, 0.146, 0.107)])
"""The tunic's skirt: its half width and half depth at these heights."""


def skirt() -> list[Form]:
    def cone(inner: float) -> Form:
        def distance(points: np.ndarray) -> np.ndarray:
            x, y, z = points[:, 0], points[:, 1] - 0.018, points[:, 2]
            wide, deep = (np.interp(z, SKIRT[:, 0], SKIRT[:, column]) for column in (1, 2))
            turn = np.arctan2(x / wide, -y / deep)
            fold = rise(z, 0.98, 0.74) * (0.0085 * np.sin(turn * 11 + 1.5 * np.sin(turn * 2 + 1)) + 0.004 * np.sin(turn * 5 + 2))
            near = np.hypot(x / wide, y / deep)
            off = (near - 1) * np.hypot(x, y) / np.maximum(near, 1e-3) - fold + inner
            return np.maximum.reduce([off * 0.95, HEM_AT + 0.006 * np.sin(turn * 4) - z - 5 * inner, z - 1.0 + 2 * inner])

        return Form(distance, np.array([-0.24, -0.21, HEM_AT - 0.01 - 5 * inner]), np.array([0.24, 0.24, 1.0]), ("hips", "thigh_L", "thigh_R"), "tunic", follow=swing)

    return [cone(0.0).but(melt=0.012), cone(0.011).but(cut=True, paint="lining")]


def swing(points: np.ndarray) -> np.ndarray:
    """The skirt hangs from the hips, and its hem goes along with the legs."""
    low = 0.88 * rise(points[:, 2], 0.945, 0.755)
    left = rise(points[:, 0], -0.10, 0.10)
    return np.stack([1 - low, low * left, low * (1 - left)], -1)


def lining(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(GREEN_DARK * 0.6, spots.at.shape), 0.95)


def trousers() -> list[Form]:
    def baggy(points: np.ndarray) -> np.ndarray:
        """Creases across the back of the knee and where the cloth is stuffed into the boot."""
        z = points[:, 2]
        near = np.maximum(rise(np.abs(z - 0.46), 0.10, 0.02), rise(z, 0.47, 0.41))
        slant = z + 0.25 * points[:, 1] + 0.05 * cloudy(points, 0.08, 3)
        return near * 0.0055 * np.sin(slant * 190) + 0.012 * (cloudy(points * [1, 1, 0.5], 0.07, 6) - 0.5)

    leg = limb([(0.082, 0.010, 0.900), (0.098, 0.002, 0.740), (0.105, -0.016, 0.560), (0.105, -0.028, 0.465), (0.104, -0.020, 0.400), (0.104, -0.014, 0.340)], [(0.062, 0.084), (0.073, 0.084), (0.063, 0.070), (0.059, 0.063), (0.062, 0.066), (0.050, 0.054)], ("thigh_L", "shin_L"), "trousers")
    seat = ball((0, 0.022, 0.900), (0.132, 0.096, 0.090), "hips", "trousers", melt=0.05)
    return [*both(shaped(leg, baggy, 0.012)), seat]


def trouser(spots: Spots) -> Coat:
    at = spots.at
    coat = cloth(spots, WOOL, WOOL_DARK, PATCH)
    mud = rise(at[:, 2] + 0.10 * (cloudy(at, 0.04, 8) - 0.5), 0.50, 0.38)
    coat.colour = mix(coat.colour, WOOL_DARK * 0.8, 0.6 * mud)
    # A patch over his left knee, sewn on with big stitches.
    side = np.maximum(np.abs(at[:, 0] - 0.108 - 0.1 * (at[:, 2] - 0.5)) / 0.040, np.abs(at[:, 2] - 0.505) / 0.048)
    on = rise(side, 1.03, 0.97) * (at[:, 1] < -0.03)
    stitches = rise(np.abs(side - 0.88), 0.07, 0.04) * rise(np.sin((at[:, 0] + at[:, 2]) * 620), 0.0, 0.4) * (at[:, 1] < -0.03)
    coat.colour = mix(coat.colour, PATCH * (0.85 + 0.25 * blotches(at, 0.006))[:, None], on)
    coat.colour = mix(coat.colour, rgb("#e2d3ae"), 0.85 * stitches)
    coat.relief = coat.relief + 0.0020 * on
    return coat


def boots() -> list[Form]:
    def worn(form: Form) -> Form:
        return shaped(form, lambda points: 0.0045 * rise(np.abs(points[:, 2] - 0.125), 0.075, 0.02) * np.sin((points[:, 2] + 0.35 * points[:, 1]) * 185) + 0.006 * (cloudy(points, 0.06, 9) - 0.5), 0.008)

    shaft = limb([(0.104, -0.018, 0.400), (0.104, -0.010, 0.310), (0.102, 0.006, 0.190), (0.101, 0.008, 0.090)], [(0.063, 0.068), (0.060, 0.068), (0.047, 0.052), (0.045, 0.053)], ("shin_L", "foot_L"), "boot")
    foot = limb([(0.101, 0.030, 0.050), (0.102, -0.040, 0.056), (0.107, -0.110, 0.040), (0.110, -0.160, 0.032)], [(0.039, 0.046), (0.043, 0.056), (0.049, 0.038), (0.038, 0.029)], "foot_L", "boot", melt=0.035)
    sole = limb([(0.101, 0.032, 0.012), (0.102, -0.040, 0.012), (0.107, -0.110, 0.012), (0.110, -0.162, 0.012)], [(0.044, 0.050), (0.042, 0.030), (0.053, 0.030), (0.042, 0.035)], "foot_L", "sole")
    flat = [trimmed(form, (0, 0, 0.001), (0, 0, -1)) for form in (worn(shaft), worn(foot))]
    under = trimmed(trimmed(sole, (0, 0, 0), (0, 0, -1)), (0, 0, 0.016), (0, 0, 1))
    cuff = limb([(0.104, -0.019, 0.440), (0.104, -0.017, 0.385), (0.104, -0.012, 0.310)], [(0.070, 0.075), (0.073, 0.079), (0.076, 0.084)], "shin_L", "cuff")
    turned = trimmed(trimmed(cuff, (0, 0, 0.342), (0, 0.25, -1)), (0, 0, 0.418), (0, -0.2, 1))
    buckle = slab((0.1525, 0.006, 0.150), (0.004, 0.012, 0.013), "shin_L", "brass", rounding=0.003)
    return both(*flat, under, turned, buckle)


def boot(spots: Spots) -> Coat:
    at = spots.at
    coat = leather(spots)
    x, y, z = np.abs(at[:, 0]), at[:, 1], at[:, 2]
    strap = np.maximum(rise(np.abs(z - 0.150 - 0.10 * y), 0.0125, 0.0105), rise(np.abs(z - 0.285), 0.0125, 0.0105))
    seam = rise(np.abs(x - 0.103), 0.0026, 0.0010) * (y > 0) * (1 - strap)
    colour = mix(coat.colour, LEATHER_DARK, 0.8 * np.maximum(strap, seam))
    mud = rise(z + 0.07 * (cloudy(at, 0.03, 12) - 0.5), 0.085, 0.02)
    colour = mix(colour, rgb("#5b4632"), 0.75 * mud)
    return Coat(colour, 0.55 + 0.35 * mud, 0, coat.relief + 0.0030 * strap - 0.0015 * seam)


def cuff(spots: Spots) -> Coat:
    coat = leather(spots)
    return Coat(coat.colour * 1.18, 0.65, 0, coat.relief)


def sole(spots: Spots) -> Coat:
    return Coat(SOLE * (0.8 + 0.5 * blotches(spots.at, 0.01))[:, None], 0.85)


def belt() -> list[Form]:
    hips = ("hips", "spine")
    middle = (0, 0.019, BELT_AT)
    return [
        hoop(middle, (0, 0, 1), (0.159, 0.120), 0.011, 0.044, hips, "strap", up=(0, 1, 0)),
        *[slab((side * 0.024, -0.105, BELT_AT), (0.0045, 0.006, 0.030), hips, "brass", rounding=0.003) for side in (1, -1)],
        *[slab((0, -0.107, BELT_AT + up), (0.027, 0.006, 0.0045), hips, "brass", rounding=0.003) for up in (0.026, -0.026)],
        slab((0.010, -0.1115, BELT_AT), (0.018, 0.003, 0.0035), hips, "brass", rounding=0.002),
        limb([(-0.030, -0.106, 0.975), (-0.044, -0.119, 0.930), (-0.047, -0.133, 0.870)], [(0.014, 0.004), (0.014, 0.004), (0.013, 0.004)], ("hips",), "strap", rounds=3),
        *pouch(),
    ]


def pouch() -> list[Form]:
    turn = facing((0.62, -0.78, 0.12))
    at = np.array([0.118, -0.082, 0.925])
    return [
        slab(at, (0.036, 0.022, 0.036), "hips", "leather", turn, rounding=0.016),
        slab(at + turn @ np.array([0, 0.006, 0.016]), (0.039, 0.021, 0.022), "hips", "strap", turn, rounding=0.012),
        ball(at + turn @ np.array([0, 0.028, 0.004]), 0.0055, "hips", "brass"),
    ]


# Steel


def shoulder_plates(line: np.ndarray, side: str) -> list[Form]:
    """A cap over the shoulder and two plates below it that lap over the upper arm; solid, as the sleeve hides their insides."""
    shoulder, along = line[0], unit(line[1] - line[0])
    up = unit(np.cross(np.cross(along, (0, 0, 1)), along))
    turn = np.stack([np.cross(along, up), along, up], -1)

    cap = ball(shoulder + 0.004 * up - 0.004 * along, (0.087, 0.088, 0.083), ("chest", f"upper_arm_{side}"), "steel", turn, follow=lambda points: np.full((len(points), 2), 0.5))
    forms = [trimmed(trimmed(cap, shoulder, -up), shoulder + 0.056 * along, along)]
    for number, start in enumerate((0.046, 0.082)):
        tube = limb([shoulder + (start - 0.01) * along, shoulder + (start + 0.055) * along], [(0.081 - 0.004 * number, 0.074 - 0.004 * number), (0.079 - 0.004 * number, 0.072 - 0.004 * number)], (f"upper_arm_{side}",), "steel", wide=turn[:, 0])
        forms.append(trimmed(trimmed(tube, shoulder, -up), shoulder + (start + 0.044) * along, along))
    rivets = [ball(shoulder + along * 0.044 + turn[:, 0] * 0.089 * np.sin(way) * 0.86 + up * (0.004 + 0.084 * np.cos(way) * 0.86), 0.0055, f"upper_arm_{side}", "brass") for way in (-1.15, 0.0, 1.15)]
    return [*forms, *rivets]


def hand_middle(line: np.ndarray) -> np.ndarray:
    return grip_middle(line[2], unit(line[2] - line[1]))


def attention(points: np.ndarray) -> np.ndarray:
    """Most on his face, then his hands; little on what the tunic's skirt hides."""
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    head = rise(z, 1.44, 1.50) * rise(x, 0.16, 0.12)
    hands = np.maximum.reduce([rise(np.linalg.norm(points - hand_middle(line), axis=-1), 0.10, 0.07) for line in (LEFT_ARM, RIGHT_ARM, THIRD_ARM)])
    hidden = rise(z, 0.73, 0.78) * rise(z, 0.96, 0.92) * rise(np.hypot(x, y), 0.16, 0.14)
    features = rise(np.linalg.norm((points - (0, -0.10, 1.62)) / (0.062, 0.05, 0.075), axis=-1), 1.15, 0.85)
    return 1 + 0.35 * head + 0.55 * head * rise(y, 0.03, -0.04) + 1.2 * features + 0.5 * hands - 0.5 * hidden


def figure() -> Figure:
    arms = {"L": LEFT_ARM, "R": RIGHT_ARM, "R2": THIRD_ARM}
    sleeves = {"L": 0.60, "R": 0.55, "R2": 0.46}
    paints = {
        "skin": skin, "face": face, "mouth": lambda spots: Coat(np.broadcast_to(MOUTH, spots.at.shape), 0.6), "eye": eye, "hair": hair,
        "tunic": tunic, "lining": lining, "trousers": trouser, "boot": boot, "cuff": cuff, "sole": sole, "leather": leather, "strap": strap, "brass": brass,
        "steel": steel, "boards": boards(SHIELD_AT, SHIELD_WAY),
        **{f"sleeve_{side}": sleeve_paint(line, sleeves[side]) for side, line in arms.items()},
        **{f"bracer_{side}": bracer_paint(line) for side, line in arms.items()},
    }
    neck_hole = Form(neckline, np.array([-0.13, -0.16, 1.29]), np.array([0.13, 0.13, 1.56]), ("chest",), "tunic", cut=True)
    body = "Human_Body"
    pieces = [
        Piece(Clay([*skull(), *features(), *hair_on_head(), *beard()]), body, 0.0026, 2900, 1.2),
        Piece(Clay([*torso(), *[sleeve(line, side, sleeves[side]) for side, line in arms.items()], neck_hole, *skirt()]), body, 0.0055, 1700),
        *[Piece(Clay(arm(line, side, GRIPS[side], left=side == "L")), body, 0.0030, 440) for side, line in arms.items()],
        Piece(Clay(trousers()), body, 0.0060, 560),
        Piece(Clay(boots()), body, 0.0045, 780),
        Piece(Clay(belt()), body, 0.0032, 420),
        Piece(Clay([bracer(line, side) for side, line in arms.items()]), body, 0.0045, 280),
        Piece(Clay([*shoulder_plates(LEFT_ARM, "L"), *shoulder_plates(RIGHT_ARM, "R")]), body, 0.0038, 520),
        Piece(Clay(round_shield(SHIELD_AT, SHIELD_WAY, hand_middle(LEFT_ARM), "shield_L")), "Shield", 0.0045, 560),
    ]
    return Figure(pieces, paints, attention=attention)
