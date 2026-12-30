"""What a clerk of Hell has the last word with, made about the hand's grip as a hammer is, its face down where the little finger is."""
import grim
from figure import Piece
from forms import Clay, ball, limb, slab
from kitchen import GRIP, black_iron
from model import Made

FACE = -0.135
"""How far along the grip the face is that it stamps with, in metres; `pipeline/handling/customs.py` brings it down by the same."""


def stamp() -> Made:
    """A stamp as large as a fist: an iron block still wet with red wax, on a handle worn smooth by more forms than there are people."""
    forms = [
        slab((0, 0, -0.092), (0.056, 0.056, 0.030), GRIP, "block", rounding=0.010),
        slab((0, 0, -0.056), (0.036, 0.036, 0.010), GRIP, "block", rounding=0.008, melt=0.010),
        slab((0, 0, FACE + 0.010), (0.060, 0.060, 0.010), GRIP, "wax", rounding=0.005),
        limb([(0, 0, -0.052), (0, 0, -0.010), (0, 0, 0.030), (0, 0, 0.066)], [0.0200, 0.0150, 0.0155, 0.0190], GRIP, "timber"),
        ball((0, 0, 0.086), 0.031, GRIP, "timber", melt=0.010),
    ]
    paints = {**grim.PAINTS, "block": black_iron}
    return Made([Piece(Clay(forms), "plain", 0.0036, 380)], paints, side=256)
