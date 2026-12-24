"""Swords, made about the hand's grip and reaching upward from it, their edges to the side."""
import grim
import numpy as np
from figure import Piece
from forms import Clay, Form, ball, limb
from kitchen import GRIP, black_iron
from model import Made
from noise import cloudy, strands
from paint import Coat, Paint, Spots, mix, rise
from tools import ground


def blade(low: float, high: float, wide: tuple[tuple[float, float, float], ...], thick: float, paint: str) -> Form:
    """A blade ground to an edge on both sides: at each of these heights, where its left and its right edge are."""
    heights, left, right = np.array(wide).T

    def distance(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        one, other = np.interp(z, heights, left), np.interp(z, heights, right)
        middle, half = (one + other) / 2, np.maximum((other - one) / 2, 1e-3)
        slope = thick / half
        side = (np.abs(x - middle) * slope + np.abs(y) - thick) / np.sqrt(1 + slope * slope)
        return np.maximum.reduce([side, low - z, z - high])

    most = max(np.abs(left).max(), np.abs(right).max())
    return Form(distance, np.array((-most, -thick, low), np.float32), np.array((most, thick, high), np.float32), GRIP, paint)


def notch(at: tuple[float, float], size: float) -> Form:
    """A bite out of an edge, where other blades met it."""
    return ball((at[0], 0, at[1]), (size, 0.03, size * 0.8), GRIP, "blade", cut=True)


def wrapped_grip(low: float, high: float) -> Form:
    return limb([(0, 0, low), (0, 0, (low + high) / 2), (0, 0, high)], [(0.0150, 0.0125), (0.0165, 0.0140), (0.0150, 0.0125)], GRIP, "leather", wide=(1, 0, 0), grain=np.array((0.9, 0.3, 0.3), np.float32))


def leather(spots: Spots) -> Coat:
    """A thong wound round and round, black with sweat."""
    coat = grim.strap(spots)
    winding = 0.5 + 0.5 * np.sin((spots.at[:, 2] + 0.25 * spots.at[:, 0]) * 2 * np.pi / 0.016)
    return Coat(coat.colour * (0.6 + 0.6 * winding)[:, None], 0.6, 0, coat.relief + 0.0018 * winding)


def eaten(under: Paint) -> Paint:
    """Iron left in the ground: deep rust in patches."""

    def paint(spots: Spots) -> Coat:
        coat, at = under(spots), spots.at
        rust = rise(cloudy(at, 0.055, 91) + 0.35 * (cloudy(at, 0.012, 94) - 0.5), 0.46, 0.76)
        colour = mix(coat.colour, mix(grim.RUST, grim.RUST_BRIGHT, cloudy(at, 0.010, 92)) * 0.50, 0.75 * rust)
        return Coat(colour, coat.rough + 0.35 * rust, coat.metal * (1 - 0.9 * rust), coat.relief + 0.0010 * rust * strands(at, spots.grain, 0.003, 0.01, 93))

    return paint


def notched_sword() -> Made:
    """A soldier's sword that lay in his grave: rust-eaten, its edges bitten, its point broken off."""
    tip = 0.80
    forms = [
        blade(0.07, tip, ((0.07, -0.0350, 0.0350), (0.50, -0.0320, 0.0320), (0.74, -0.0285, 0.0285), (tip, -0.0260, 0.0010)), 0.0068, "blade"),
        *[notch(at, size) for at, size in (((0.0360, 0.300), 0.0115), ((0.0340, 0.455), 0.0150), ((0.0350, 0.500), 0.0090), ((-0.0350, 0.385), 0.0130), ((-0.0320, 0.620), 0.0160), ((0.0310, 0.655), 0.0110))],
        limb([(-0.105, 0, 0.050), (-0.060, 0, 0.068), (0, 0, 0.070), (0.060, 0, 0.072), (0.108, 0, 0.092)], [(0.0100, 0.0085), (0.0085, 0.0090), (0.0110, 0.0130), (0.0085, 0.0090), (0.0110, 0.0085)], GRIP, "iron", wide=(0, 0, 1)),
        wrapped_grip(-0.062, 0.064),
        ball((0, 0, -0.078), (0.0230, 0.0170, 0.0210), GRIP, "iron"),
    ]

    def edge(points: np.ndarray) -> np.ndarray:
        return 0.031 - np.abs(points[:, 0])

    steel = grim.bloodied(eaten(ground(black_iron, edge)), (0, 0, 0.62), (0.05, 0.03, 0.18))
    return Made([Piece(Clay(forms), "plain", 0.0030, 420)], {**grim.PAINTS, "leather": leather, "blade": steel, "iron": eaten(black_iron)}, side=512)
