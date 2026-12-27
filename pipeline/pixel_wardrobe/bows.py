"""The bow and the crossbow, whose limbs and strings the game draws by itself, and what they shoot."""
from collections.abc import Sequence

import numpy as np
from tools import BLACK, BLOOD, BONE, BRASS, DARK_IRON, DRIED, EDGE, FEATHER, GRAIN, GRIP, GUT, IRON, PATINA, POLE, PROUD, STEEL, WOOD, WORN, Part, Tool, edgewise, plate, rivets, round_thing, strip


def bow() -> Tool:
    """A dark bow with tips of bone, pale along its belly, bound with rope over old cracks. Its string is at the first axis' side, as every bow's."""
    root, tip, end = (0.0, 0.08), (-0.160, 0.700), (-0.165, 0.790)

    def half(up: int) -> list[Part]:
        flipped = lambda *points: [(ahead, up * along) for ahead, along in points]
        bound = [((-0.004, 0.135), 0.052), ((-0.0105, 0.225), 0.051), ((-0.014, 0.243), 0.051), ((-0.0175, 0.261), 0.050), ((-0.047, 0.440), 0.047), ((-0.054, 0.460), 0.046)]
        return edgewise(
            *strip(GRIP, flipped((0.0, 0.05), (-0.025, 0.34), (-0.075, 0.53), tip), (0.046, 0.045, 0.040, 0.031), 0.021),
            *strip(WOOD, flipped((-0.017, 0.09), (-0.040, 0.33), (-0.086, 0.515), (-0.156, 0.660)), (0.012, 0.012, 0.011, 0.008), 0.021 + PROUD),
            *strip(BONE, flipped((-0.145, 0.665), end), (0.041, 0.024), 0.0225),
            *strip(GRAIN, flipped((-0.151, 0.708), (-0.158, 0.722)), (0.040, 0.038), 0.0240),
            *(part for (ahead, along), wide in bound for part in strip(GUT, flipped((ahead + 0.0008, along - 0.005), (ahead - 0.0008, along + 0.005)), (wide, wide), 0.0245)),
        )

    hinged = {}
    for name, up in (("upper", 1), ("lower", -1)):
        hinged[f"limb-{name}"] = ((0.0, up * root[1], 0.0), half(up))
        hinged[f"string-{name}"] = ((-tip[0], up * tip[1], 0.0), edgewise(*strip(GUT, [(tip[0], up * tip[1]), (tip[0], 0)], (0.011, 0.011), 0.0055)))
    grip = [plate(BLACK, [(-0.025, -0.09), (0.027, -0.09), (0.029, 0.0), (0.027, 0.09), (-0.025, 0.09), (-0.027, 0.0)], 0.0245), *(plate(GRIP, [(-0.029, along - 0.005), (0.031, along - 0.001), (0.031, along + 0.009), (-0.029, along + 0.005)], 0.0265) for along in (-0.066, -0.033, 0.0, 0.033, 0.066))]
    return Tool(edgewise(*grip), hinged)


def shot(long: float, thick: float, head: float, vane: float) -> list[Part]:
    """What flies: a shaft with a barbed bright head this long, and vanes this long, striped so that they are seen from afar."""
    wide = thick * 3.2

    def tail(colour: str, low: float, high: float, off: float) -> list[Part]:
        outline = [(-thick, low), (thick, low), (wide, low + 0.012), (wide, high - 0.030), (thick, high), (-thick, high), (-wide, high - 0.030), (-wide, low + 0.012)]
        return [plate(colour, outline, 0.0045 + off), *edgewise(plate(colour, outline, 0.0045 + off))]

    def band(colour: str, low: float, high: float, off: float) -> list[Part]:
        outline = [(-wide * 1.02, low), (wide * 1.02, low), (wide * 1.02, high), (-wide * 1.02, high)]
        return [plate(colour, outline, 0.0045 + off), *edgewise(plate(colour, outline, 0.0045 + off))]

    point = [(-head * 0.42, long - head * 1.18), (-head * 0.10, long - head * 0.95), (head * 0.10, long - head * 0.95), (head * 0.42, long - head * 1.18), (0.0, long)]
    return [
        round_thing(POLE, (0, 0, 0), "y", [(0, thick), (long - head * 0.9, thick * 0.9)], 6),
        round_thing(GUT, (0, 0, 0), "y", [(long - head * 1.35, thick * 1.35), (long - head * 1.05, thick * 1.25)], 6),
        plate(EDGE, point, thick * 0.7),
        *edgewise(plate(STEEL, [(0.8 * ahead, along) for ahead, along in point[:-1]] + [(0.0, long - 0.01)], thick * 0.6)),
        *tail(FEATHER, 0.02, 0.02 + vane, 0),
        *band(BLOOD, 0.02 + vane * 0.38, 0.02 + vane * 0.60, 0.001),
    ]


def arrow() -> list[Part]:
    return shot(0.78, 0.011, 0.11, 0.17)


def bolt() -> list[Part]:
    return shot(0.35, 0.014, 0.09, 0.10)


def crossbow() -> Tool:
    """A black steel bow lashed across a stock of warm wood inlaid with bone, a stirrup before it, brass where the nut is."""
    root, tip, nock = (0.03, 0.40, -0.022), (0.33, 0.345, -0.034), (0.0, 0.30, -0.044)

    def across(colour: str, line: Sequence[tuple[float, float]], wide: Sequence[float], half: float, high: float) -> list[Part]:
        """A strip that lies level across the stock, each point given to the side and along."""
        turned = edgewise(*strip(colour, [(-side, along) for side, along in line], wide, half))
        return [(paint, points + np.array([0, 0, high]), triangles) for paint, points, triangles in turned]

    hinged = {}
    for name, side in (("upper", 1), ("lower", -1)):
        limb = [
            *across(DARK_IRON, [(side * 0.02, 0.405), (side * 0.17, 0.400), (side * 0.34, 0.342)], (0.044, 0.040, 0.029), 0.019, root[2]),
            *across(WORN, [(side * 0.05, 0.417), (side * 0.17, 0.411), (side * 0.32, 0.360)], (0.010, 0.010, 0.008), 0.019 + PROUD, root[2]),
            *across(EDGE, [(side * 0.318, 0.358), (side * 0.362, 0.338)], (0.034, 0.024), 0.021, root[2]),
            *across(GUT, [(side * 0.300, 0.362), (side * 0.312, 0.358)], (0.036, 0.036), 0.0225, root[2]),
        ]
        hinged[f"limb-{name}"] = ((side * root[0], *root[1:]), limb)
        hinged[f"string-{name}"] = ((side * tip[0], tip[1], nock[2]), across(GUT, [(side * tip[0], tip[1]), (0.0, nock[1])], (0.012, 0.012), 0.0060, nock[2]))
    lashed = [plate(GUT, [(-0.046, along), (0.032, along + 0.006), (0.032, along + 0.017), (-0.046, along + 0.011)], 0.0315) for along in (0.366, 0.390, 0.414)]
    whole = [
        plate(WOOD, [(-0.032, 0.44), (-0.032, -0.06), (-0.010, -0.33), (0.085, -0.33), (0.045, -0.12), (0.024, 0.02), (0.022, 0.44)][::-1], 0.025),
        plate(GRIP, [(-0.013, -0.335), (0.088, -0.335), (0.080, -0.305), (-0.013, -0.305)], 0.027),
        *(plate(GRAIN, [(start, low), (start + 0.006, low), (end + 0.006, high), (end, high)], 0.025 + PROUD) for start, low, end, high in ((0.058, -0.29, 0.030, -0.14), (-0.016, -0.10, -0.018, 0.06), (0.004, 0.15, 0.002, 0.34))),
        plate(BONE, [(-0.041, 0.10), (-0.030, 0.10), (-0.030, 0.35), (-0.041, 0.35)], 0.015),
        plate(BONE, [(-0.008, -0.05), (0.000, -0.07), (0.008, -0.05), (0.000, -0.03)], 0.025 + PROUD),
        plate(BONE, [(0.012, -0.19), (0.022, -0.22), (0.034, -0.19), (0.022, -0.16)], 0.025 + PROUD),
        plate(BRASS, [(-0.048, 0.085), (0.018, 0.085), (0.018, 0.145), (-0.036, 0.145)], 0.0285),
        plate(PATINA, [(-0.030, 0.095), (0.008, 0.095), (0.008, 0.108), (-0.030, 0.108)], 0.0300),
        *rivets(IRON, 0.0075, (-0.004, 0.128), half=0.0315),
        round_thing(BONE, (0, 0.118, -0.044), "x", [(-0.014, 0.017), (0.014, 0.017)], 8),
        *strip(DARK_IRON, [(0.030, 0.10), (0.066, 0.02), (0.090, -0.14)], (0.015, 0.015, 0.013), 0.0085),
        *across(DARK_IRON, [(-0.052, 0.43), (-0.050, 0.545), (0.050, 0.545), (0.052, 0.43)], (0.019, 0.019, 0.019, 0.019), 0.013, -0.008),
        plate(GRIP, [(-0.043, 0.358), (0.029, 0.358), (0.029, 0.438), (-0.043, 0.438)], 0.0295),
        *lashed,
        plate(DRIED, [(0.000, 0.20), (0.020, 0.19), (0.022, 0.28), (0.006, 0.30)], 0.025 + PROUD),
    ]
    return Tool(whole, hinged)
