"""What the creatures strike with, for pixel art: larger than life, of a few flat faces, with a bright edge. They lie as
those for ordinary 3D do: upward from the grip, their edges to the side."""
from tools import BLOOD, DARK_IRON, EDGE, GRIP, Part, edgewise, plate, round_thing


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


HELD = {"flaying-blade": flaying_blade}
