"""What iron is beaten with, made about the hand's grip as a cleaver is, its face where a cleaver's edge is."""
import grim
import numpy as np
from figure import Piece
from forms import Clay, limb, slab
from kitchen import GRIP, black_iron
from model import Made
from tools import ground

HEAD = 0.36
"""How far over the grip the middle of the head is, in metres."""
FACE, PEEN = -0.095, 0.085
"""How far from the handle the head's face is, and its other end, which tapers to a wedge."""


def hammer() -> Made:
    """A smith's hammer: a heavy iron head, its face bright with use, on a handle worn thin where it is held."""
    forms = [
        slab((0, (FACE + 0.030) / 2, HEAD), (0.036, (0.030 - FACE) / 2, 0.036), GRIP, "head", rounding=0.008),
        slab((0, FACE + 0.016, HEAD), (0.041, 0.016, 0.041), GRIP, "head", rounding=0.007, melt=0.006),
        limb([(0, 0.020, HEAD), (0, 0.055, HEAD), (0, PEEN, HEAD - 0.004)], [(0.034, 0.034), (0.033, 0.022), (0.031, 0.008)], GRIP, "head", wide=(1, 0, 0), melt=0.008),
        limb([(0, 0, -0.130), (0, 0, -0.060), (0, 0.002, 0.040), (0, 0, 0.200), (0, 0, HEAD + 0.052)], [(0.0175, 0.0145), (0.0150, 0.0125), (0.0155, 0.0125), (0.0140, 0.0115), (0.0165, 0.0125)], GRIP, "timber", wide=(0, 1, 0), melt=0.0),
    ]
    paints = {**grim.PAINTS, "head": ground(black_iron, lambda points: points[:, 1] - FACE)}
    return Made([Piece(Clay(forms), "plain", 0.0036, 420)], paints, side=256)
