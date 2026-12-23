"""What a kitchen gives to carry: rigid things, made about the hand's grip, reaching upward from it."""
import numpy as np

import grim
from figure import Piece
from forms import Clay, Form, ball, hoop, limb
from model import Made
from noise import blotches, cloudy
from paint import Coat, Spots, mix, rgb, rise

GRIP = ("grip",)
BLACK, GREASE, SCALE = rgb("#1f1d1c"), rgb("#3a2415"), rgb("#4c4743")


def black_iron(spots: Spots) -> Coat:
    """Cast iron black with years of burnt fat, rusting at its edges."""
    at = spots.at
    burnt = cloudy(at, 0.045, 11)
    rust = rise(cloudy(at, 0.030, 12), 0.54, 0.68)
    colour = mix(mix(BLACK, SCALE, rise(burnt, 0.50, 0.75)), GREASE, 0.6 * rise(cloudy(at, 0.02, 13), 0.55, 0.75))
    colour = mix(colour, grim.RUST, 0.75 * rust)
    pits = rise(blotches(at, 0.006, 14), 0.70, 0.90)
    return Coat(colour * (0.85 + 0.3 * blotches(at, 0.004))[:, None], 0.38 + 0.4 * rust, 0.55 * (1 - rust), 0.0010 * burnt - 0.0012 * pits)


def frying_pan() -> Made:
    """A heavy, dented frying pan with old blood dried on it."""
    middle, radius = 0.335, 0.128

    def bowl(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        out = np.hypot(y, z - middle) + 0.0025 * np.sin(np.arctan2(y, z - middle) * 3 + 1)
        # Its floor is flat and its side slopes up to the rim; a dent sits where it meets heads.
        knock = np.exp(-(((y - 0.03) / 0.045) ** 2 + ((z - middle - 0.04) / 0.05) ** 2))
        floor = 0.036 * rise(out, 0.082, radius) - 0.010 * knock
        return np.maximum(np.abs(x - floor) * 0.90 - 0.0050 - 0.0028 * rise(out, radius - 0.012, radius), (out - radius) * 0.9)

    forms = [
        Form(bowl, np.array((-0.030, -radius - 0.01, middle - radius - 0.01), np.float32), np.array((0.055, radius + 0.01, middle + radius + 0.01), np.float32), GRIP, "pan"),
        limb([(0.026, 0, middle - radius + 0.012), (0.018, 0, 0.165), (0.004, 0, 0.09), (0, 0, 0.0), (0, 0, -0.085)], [(0.0150, 0.0060), (0.0110, 0.0060), (0.0100, 0.0075), (0.0125, 0.0090), (0.0145, 0.0080)], GRIP, "pan", wide=(0, 1, 0), melt=0.010),
        limb([(0, 0, -0.050), (0, 0, 0.055)], [(0.0165, 0.0135), (0.0160, 0.0130)], GRIP, "rope", wide=(0, 1, 0), grain=np.array((0.3, 0.9, 0.3), np.float32)),
        hoop((0, 0, -0.102), (1, 0, 0), (0.0145, 0.0145), 0.0075, 0.0070, GRIP, "pan"),
        *[ball((0.031, side * 0.010, middle - radius + 0.024), 0.0055, GRIP, "pan") for side in (1, -1)],
    ]
    paint = grim.bloodied(black_iron, (0.0, 0.02, middle + 0.05), (0.06, 0.12, 0.12))
    return Made([Piece(Clay(forms), "plain", 0.0036, 420)], {**grim.PAINTS, "pan": paint}, side=512)


def ladle() -> Made:
    """A long iron soup ladle."""

    def bowl(points: np.ndarray) -> np.ndarray:
        own = points - np.array((0.030, 0, 0.415), np.float32)
        lump = np.linalg.norm(own / (0.040, 0.050, 0.050), axis=-1)
        return np.maximum((np.abs(lump - 0.94) - 0.06) * 0.043, own[:, 0] - 0.012)

    forms = [
        Form(bowl, np.array((-0.02, -0.06, 0.36), np.float32), np.array((0.05, 0.06, 0.47), np.float32), GRIP, "pan"),
        limb([(0.028, 0, 0.372), (0.012, 0, 0.330), (0, 0, 0.20), (0, 0, 0), (0, 0, -0.10)], [(0.0100, 0.0060), (0.0080, 0.0065), (0.0070, 0.0065), (0.0085, 0.0075), (0.0100, 0.0065)], GRIP, "pan", wide=(0, 1, 0), melt=0.008),
        limb([(0, 0, -0.10), (-0.014, 0, -0.125), (-0.030, 0, -0.108)], [0.0065, 0.0060, 0.0045], GRIP, "pan", melt=0.004),
        limb([(0, 0, -0.045), (0, 0, 0.050)], [0.0135, 0.0130], GRIP, "rope", grain=np.array((0.3, 0.9, 0.3), np.float32)),
    ]
    return Made([Piece(Clay(forms), "plain", 0.0030, 340)], {**grim.PAINTS, "pan": black_iron}, side=256)
