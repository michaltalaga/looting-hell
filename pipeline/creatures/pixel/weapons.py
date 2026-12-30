"""What the creatures strike with, and a paper that some of them read, for pixel art: larger than life, of a few flat faces, with a bright edge. They lie as
those for ordinary 3D do: upward from the grip, their edges to the side."""
import numpy as np
from tools import BLOOD, DARK_IRON, EDGE, GRIP, Part, edgewise, plate, round_thing

from stances import PERMIT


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


SKULL, PALER, NOSTRIL, GUMS, THROAT, TOOTH = "#b39a68", "#dccb98", "#2a1a12", "#a02a20", "#320a0a", "#f2e8cc"
"""What a mouth is of: bare bone, as a dark one would be lost on the dark head it is shown before."""
HIDE, FOLD = "#7d5a42", "#54382a"
"""A worm's, which has no bones."""
HINGED = -0.06
"""How far ahead the two jaws meet: open wider than it is long, a mouth lies in its picture with whichever jaw is further from the grip on top."""
ABOVE, BELOW = 30, -32
"""How far each jaw is opened, in degrees."""


def opened(degrees: float, *outline: tuple[float, float]) -> list[tuple[float, float]]:
    """Half of a mouth seen from its side, opened this far: each corner given along the jaw from where it is hinged and up from its gums, and found ahead and along the grip."""
    sine, cosine = np.sin(np.radians(degrees)), np.cos(np.radians(degrees))
    return [(HINGED - far * sine - up * cosine, far * cosine - up * sine) for far, up in outline]


def fangs(degrees: float, half: float, *each: tuple[float, float, float]) -> list[Part]:
    """Teeth along such a jaw: where along it, how wide at the root and how far out of the gums, each bent back a little."""
    return [plate(TOOTH, opened(degrees, (far - wide / 2, 0), (far + wide / 2, 0), (far + wide / 6, out * 0.6), (far - wide / 4, out)), half) for far, wide, out in each]


def jaws() -> list[Part]:
    """What a hound bites with: its mouth alone, wide open, bloody from the last bite."""
    return edgewise(
        plate(THROAT, [*opened(ABOVE, (-0.02, 0.02), (0.36, 0.01)), *opened(BELOW, (0.33, -0.01))], 0.016),
        plate(GUMS, opened(BELOW, (0.04, 0.0), (0.12, 0.052), (0.21, 0.046), (0.27, 0.0)), 0.020),
        plate(SKULL, opened(ABOVE, (-0.06, -0.03), (-0.05, 0.09), (0.06, 0.135), (0.14, 0.120), (0.21, 0.075), (0.38, 0.070), (0.42, 0.035), (0.41, 0.0)), 0.036),
        plate(PALER, opened(ABOVE, (0.0, 0.085), (0.06, 0.112), (0.13, 0.098), (0.20, 0.052), (0.34, 0.048), (0.34, 0.028), (0.18, 0.030), (0.10, 0.060)), 0.039),
        plate(NOSTRIL, opened(ABOVE, (0.365, 0.075), (0.405, 0.075), (0.432, 0.045), (0.420, 0.020), (0.375, 0.035)), 0.042),
        plate(GUMS, opened(ABOVE, (0.03, -0.018), (0.03, 0.020), (0.40, 0.018), (0.40, -0.012)), 0.040),
        plate(SKULL, opened(BELOW, (-0.06, 0.03), (0.35, 0.0), (0.37, -0.03), (0.31, -0.070), (0.10, -0.085), (-0.04, -0.07)), 0.032),
        plate(PALER, opened(BELOW, (0.05, -0.040), (0.31, -0.032), (0.29, -0.052), (0.10, -0.062)), 0.035),
        plate(GUMS, opened(BELOW, (0.03, -0.018), (0.03, 0.018), (0.36, 0.014), (0.36, -0.016)), 0.036),
        *fangs(ABOVE, 0.044, (0.345, 0.074, -0.150), (0.245, 0.062, -0.074), (0.165, 0.060, -0.066)),
        *fangs(BELOW, 0.042, (0.315, 0.068, 0.125), (0.225, 0.058, 0.064)),
        plate(BLOOD, opened(ABOVE, (0.330, -0.085), (0.362, -0.085), (0.352, -0.115), (0.326, -0.152)), 0.046),
        plate(BLOOD, opened(BELOW, (0.300, 0.075), (0.332, 0.075), (0.318, 0.100), (0.297, 0.127)), 0.046),
    )


def maw() -> list[Part]:
    """What a worm bites with: its round mouth seen from before it, long and short teeth all round, pointing inward."""
    middle = (0, 0.20, 0)

    def ring(radius: float, turn: float) -> tuple[float, float]:
        return radius * np.sin(turn), middle[1] + radius * np.cos(turn)

    turns = np.radians(np.arange(10) * 36 + 8)
    teeth = [plate(TOOTH, [ring(0.148, turn - 0.20), ring(0.148, turn + 0.20), ring(0.052 if step % 2 else 0.092, turn + 0.12)], 0.046) for step, turn in enumerate(turns)]
    folds = [plate(FOLD, [ring(0.150, turn - 0.30), ring(0.185, turn - 0.32), ring(0.214, turn), ring(0.185, turn + 0.32), ring(0.150, turn + 0.30)], 0.034) for turn in turns]
    return edgewise(
        round_thing(HIDE, middle, "x", [(-0.030, 0.196), (0.030, 0.196)], 20),
        *folds,
        round_thing(GUMS, middle, "x", [(-0.038, 0.162), (0.038, 0.162)], 14),
        round_thing(THROAT, middle, "x", [(-0.042, 0.128), (0.042, 0.128)], 14),
        *teeth,
    )


PAPER, INK, SEAL = "#f0e4bd", "#33231b", "#c01712"


def permit() -> list[Part]:
    """One sheet of paper about its middle, the side that is read ahead: few lines, as more would blur, and a great red seal."""
    wide, high = PERMIT

    def laid(colour: str, left: float, right: float, low: float, top: float, off: float) -> Part:
        """A strip on the sheet, its sides as shares of its width and height, so far off its middle."""
        return plate(colour, [(-right * wide, low * high), (-left * wide, low * high), (-left * wide, top * high), (-right * wide, top * high)], 0.002, off)

    lines = [laid(INK, -0.76, right, middle - 0.060, middle + 0.060, 0.006) for middle, right in ((0.70, 0.40), (0.36, 0.76), (0.08, 0.62), (-0.20, 0.76))]
    return edgewise(plate(PAPER, [(-wide, -high), (wide, -high), (wide, high), (-wide, high)], 0.004), *lines, laid(INK, -0.76, 0.0, -0.74, -0.64, 0.006), laid(SEAL, 0.22, 0.72, -0.84, -0.46, 0.008))


HELD = {"flaying-blade": flaying_blade, "jaws": jaws, "maw": maw, "permit": permit}
