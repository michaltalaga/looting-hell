"""What the creatures hold. What they strike with are rigid things made about the hand's grip, reaching upward from it, their edges to the side."""
import grim
import numpy as np
from blades import blade, eaten, leather, notch
from figure import Piece
from forms import Clay, ball, limb, slab
from kitchen import GRIP, black_iron
from model import Made
from noise import cloudy
from paint import Coat, Spots, mix, rgb, rise
from tools import ground

from stances import PERMIT

TEETH = np.arange(0.250, 0.820, 0.080)
"""How high each saw tooth of the flaying blade starts."""


def flaying_blade() -> Made:
    """A great single-edged blade, its back filed into saw teeth, its tip hooked to pull a hide off."""
    cutting = ((0.08, -0.030), (0.34, -0.042), (0.62, -0.078), (0.80, -0.096), (0.95, -0.076), (1.05, 0.010), (1.10, 0.096))
    teeth = [spot for low in TEETH for spot in ((low, 0.010), (low + 0.066, 0.046), (low + 0.068, 0.010))]
    back = ((0.08, 0.030), (0.24, 0.030), *teeth, (0.90, 0.014), (0.99, 0.034), (1.10, 0.098))
    heights = sorted({high for high, _ in (*cutting, *back)})
    wide = tuple((high, float(np.interp(high, *np.array(cutting).T)), float(np.interp(high, *np.array(back).T))) for high in heights)
    forms = [
        blade(0.08, 1.10, wide, 0.0095, "blade"),
        *[notch(at, size) for at, size in (((-0.068, 0.500), 0.0200), ((-0.098, 0.720), 0.0160))],
        limb([(-0.078, 0, 0.098), (-0.040, 0, 0.076), (0, 0, 0.074), (0.040, 0, 0.076), (0.074, 0, 0.050)], [(0.0110, 0.0110), (0.0130, 0.0140), (0.0170, 0.0185), (0.0130, 0.0140), (0.0110, 0.0110)], GRIP, "iron", wide=(0, 0, 1)),
        limb([(0, 0, -0.120), (0, 0, 0), (0, 0, 0.070)], [(0.0175, 0.0150), (0.0190, 0.0165), (0.0175, 0.0150)], GRIP, "leather", grain=np.array((0.9, 0.3, 0.3), np.float32)),
        ball((0, 0, -0.140), (0.0250, 0.0230, 0.0240), GRIP, "iron"),
    ]

    def edge(points: np.ndarray) -> np.ndarray:
        return points[:, 0] - np.interp(points[:, 2], *np.array(cutting).T) + 0.004

    steel = grim.bloodied(eaten(ground(black_iron, edge)), (-0.04, 0, 0.78), (0.08, 0.03, 0.24))
    return Made([Piece(Clay(forms), "fighter", 0.0030, 620)], {**grim.PAINTS, "leather": leather, "blade": steel, "iron": eaten(black_iron)}, side=512)


LINE_EVERY = 0.036
"""How far one written line of a permit is from the next, in metres."""


def permit() -> Made:
    """One sheet of paper about its middle, the side that is read ahead: a heading, lines in a clerk's hand, a great red seal and a signature."""
    wide, high = PERMIT
    paper, ink, wax = rgb("#e2d3a6"), rgb("#1c120e"), rgb("#a3130f")

    def written(spots: Spots) -> Coat:
        x, _, z = spots.at.T
        read = spots.out[:, 1] < -0.5
        worn = mix(paper * 0.80, paper, rise(cloudy(spots.at, 0.060, 11), 0.35, 0.60))
        row = (z + high) / LINE_EVERY
        words = np.sin(x * 95 + 7 * np.floor(row)) + 0.8 * np.sin(x * 210 + 3 * np.floor(row)) > -0.75
        lines = (np.abs(row % 1 - 0.5) < 0.17) & words & (np.abs(x) < 0.78 * wide) & (z < 0.52 * high) & (z > -0.42 * high)
        heading = (np.abs(z - 0.72 * high) < 0.022) & (np.abs(x) < 0.62 * wide) & (np.sin(x * 120) > -0.8)
        signed = np.abs(z + 0.70 * high - 0.022 * np.sin(x * 105) * np.cos(x * 31)) < 0.0065
        signed &= (x < 0.10 * wide) & (x > -0.80 * wide)
        colour = mix(worn, ink, 0.92 * (read & (lines | heading | signed)))
        return Coat(colour, 0.9)

    sealed = ball((0.52 * wide, -0.006, -0.66 * high), (0.036, 0.011, 0.036), GRIP, "sealing wax")
    coats = {"paper": written, "sealing wax": lambda spots: Coat(np.broadcast_to(wax, spots.at.shape), 0.35, 0, 0.004 * cloudy(spots.at, 0.014, 5))}
    return Made([Piece(Clay([slab((0, 0, 0), (wide, 0.0045, high), GRIP, "paper", rounding=0.002)]), "fighter", 0.0040, 60), Piece(Clay([sealed]), "fighter", 0.0030, 90)], {**grim.PAINTS, **coats}, side=512)


HELD = {"flaying-blade": flaying_blade, "permit": permit}
"""What is made for ordinary 3D, by the names its models have."""
