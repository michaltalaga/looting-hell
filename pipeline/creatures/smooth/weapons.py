"""What the creatures strike with: rigid things made about the hand's grip, reaching upward from it, their edges to the
side."""
import grim
import numpy as np
from blades import blade, eaten, leather, notch
from figure import Piece
from forms import Clay, ball, limb
from kitchen import GRIP, black_iron
from model import Made
from tools import ground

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


HELD = {"flaying-blade": flaying_blade}
"""What is made for ordinary 3D, by the names its models have."""
