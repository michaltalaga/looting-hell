"""What the creatures strike with, for pixel art: larger than life, of a few flat faces, with a bright edge. They lie as
those for ordinary 3D do: upward from the grip, their edges to the side."""
import numpy as np
from tools import BLOOD, EDGE, GRIP, Part, plate, round_thing

RUST, DARK_IRON = "#8a4a2a", "#565459"
ACROSS = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)
"""Turns a kitchen thing, whose edge is ahead, to a blade's place in the hand, its edge to the side."""


def notched_sword() -> list[Part]:
    """Rusted, its edges bitten, its point broken off."""
    return edgewise(
        round_thing(GRIP, (0, 0, 0), "y", [(-0.12, 0.026), (0.08, 0.026)], 6),
        plate(DARK_IRON, [(-0.13, 0.070), (0.13, 0.085), (0.13, 0.130), (-0.13, 0.115)], 0.026),
        plate(EDGE, [(-0.052, 0.12), (0.052, 0.12), (0.052, 0.36), (0.020, 0.40), (0.050, 0.45), (0.046, 0.80), (-0.030, 0.92), (-0.046, 0.62), (-0.018, 0.58), (-0.050, 0.53)], 0.014),
        plate(RUST, [(-0.030, 0.12), (0.030, 0.12), (0.022, 0.36), (0.012, 0.42), (-0.010, 0.55), (-0.028, 0.45)], 0.018),
        plate(BLOOD, [(-0.044, 0.66), (0.048, 0.60), (0.047, 0.80), (-0.029, 0.93)], 0.018),
    )


def flaying_blade() -> list[Part]:
    """A great curved blade with saw teeth down its back."""
    teeth = [plate(DARK_IRON, [(-0.020, low), (0.0, low), (0.0, low + 0.125), (-0.085, low + 0.115)], 0.014) for low in (0.22, 0.36, 0.50, 0.64)]
    return edgewise(
        round_thing(GRIP, (0, 0, 0), "y", [(-0.15, 0.028), (0.08, 0.028)], 6),
        plate(DARK_IRON, [(-0.11, 0.075), (0.11, 0.075), (0.11, 0.125), (-0.11, 0.125)], 0.028),
        plate(DARK_IRON, [(-0.022, 0.12), (0.045, 0.12), (0.075, 0.60), (0.095, 0.80), (0.020, 1.00), (-0.110, 1.14), (-0.045, 0.94), (-0.022, 0.80)], 0.016),
        plate(EDGE, [(0.040, 0.13), (0.075, 0.13), (0.115, 0.60), (0.135, 0.80), (0.060, 1.01), (-0.112, 1.145), (0.015, 0.99), (0.085, 0.80), (0.068, 0.60)], 0.013),
        plate(BLOOD, [(0.000, 0.62), (0.118, 0.62), (0.137, 0.80), (0.090, 0.93), (0.030, 0.84)], 0.019),
        *teeth,
    )


def edgewise(*parts: Part) -> list[Part]:
    return [(colour, points @ ACROSS.T, triangles) for colour, points, triangles in parts]


HELD = {"notched-sword": notched_sword, "flaying-blade": flaying_blade}
