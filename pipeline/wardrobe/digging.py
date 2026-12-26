"""What graves are dug with, made about the right hand's grip as weapons on poles are, its blade at the bottom."""
import grim
import numpy as np
from figure import Piece
from forms import Clay, Form, limb
from kitchen import GRIP, black_iron
from model import Made
from noise import cloudy
from paint import Coat, Paint, Spots, mix, rise
from tools import ground

TOP, SHOULDER, TIP = 0.45, -0.53, -0.90
"""How high over the grip the handle ends, and how far under it the blade begins and ends, in metres."""
HALF = 0.098
"""Half the blade's width, in metres."""
DISH = 0.016
"""How deep the blade is hollowed to hold earth, in metres."""


def tip_at(x: np.ndarray) -> np.ndarray:
    """How low the blade reaches this far from its middle: rounded, lowest in the middle."""
    return TIP + 0.045 * (x / HALF) ** 2


def blade(paint: str, thick: float, out: float, within: float | None = None) -> Form:
    """The hollowed blade, this thick to each side and this much larger than its outline; with `within`, only that much of it in from its sides and its tip."""

    def distance(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        hollow = DISH * (1 - np.clip(np.abs(x) / HALF, 0, 1) ** 2) * rise(z, SHOULDER, SHOULDER - 0.12)
        side, low, high = np.abs(x) - HALF, tip_at(x) - z, z - SHOULDER
        edge = np.maximum(side, low)
        parts = [np.abs(y - hollow) - thick, edge - out, high - out]
        return np.maximum.reduce(parts if within is None else [*parts, -edge - within])

    reach = HALF + out
    return Form(distance, np.array((-reach, -thick, TIP - out), np.float32), np.array((reach, DISH + thick, SHOULDER + out), np.float32), GRIP, paint)


def muddied(under: Paint) -> Paint:
    """Grave earth dried on the blade, thickest where it goes in."""

    def paint(spots: Spots) -> Coat:
        coat, at = under(spots), spots.at
        mud = rise(-at[:, 2] + 0.30 * (cloudy(at, 0.045, 95) - 0.5), -SHOULDER + 0.10, -SHOULDER + 0.24) * rise(cloudy(at, 0.022, 96), 0.34, 0.48)
        colour = mix(coat.colour, grim.EARTH * (0.7 + 0.6 * cloudy(at, 0.008, 97))[:, None], 0.85 * mud)
        return Coat(colour, coat.rough + mud * (0.95 - coat.rough), coat.metal * (1 - mud), coat.relief + 0.0025 * mud)

    return paint


def spade() -> Made:
    """A gravedigger's spade: a wooden blade shod with iron, on a shaft with a crosspiece."""
    forms = [
        blade("board", 0.0095, 0.0),
        blade("shoe", 0.0125, 0.004, within=0.026),
        limb([(0, 0.006, SHOULDER - 0.10), (0, 0.004, SHOULDER), (0.004, 0, -0.25), (-0.002, 0, 0.10), (0, 0, TOP - 0.012)], [(0.0120, 0.0110), (0.0215, 0.0180), 0.0165, 0.0160, 0.0165], GRIP, "timber", melt=0.010),
        limb([(-0.068, 0, TOP - 0.010), (0, 0, TOP - 0.014), (0.068, 0, TOP - 0.010)], [0.0135, 0.0160, 0.0135], GRIP, "timber", melt=0.010),
    ]
    paints = {**grim.PAINTS, "board": muddied(grim.timber), "shoe": muddied(ground(black_iron, lambda points: points[:, 2] - tip_at(points[:, 0])))}
    return Made([Piece(Clay(forms), "plain", 0.0036, 460)], paints, side=512)
