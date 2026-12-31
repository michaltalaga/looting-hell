"""What Hell's clerks have in their hands, in a few large shapes."""
from tools import BLOOD, BRASS, DARK_IRON, GRIP, IRON, POLE, Part, round_thing


def stamp() -> list[Part]:
    """A stamp half as large again as it is, or nobody would know it from a fist: a black block, its foot wet with red wax, under a pale knob."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.070, 0.024), (0.0, 0.022), (0.075, 0.025)], 8),
        round_thing(POLE, (0, 0, 0), "y", [(0.070, 0.026), (0.090, 0.046), (0.125, 0.046), (0.142, 0.026)], 8),
        round_thing(BRASS, (0, 0, 0), "y", [(-0.074, 0.040), (-0.062, 0.040)], 8),
        round_thing(DARK_IRON, (0, 0, 0), "y", [(-0.128, 0.082), (-0.084, 0.082), (-0.072, 0.050)], 8),
        round_thing(IRON, (0, 0, 0), "y", [(-0.092, 0.084), (-0.082, 0.082)], 8),
        round_thing(BLOOD, (0, 0, 0), "y", [(-0.150, 0.080), (-0.128, 0.088)], 8),
    ]
