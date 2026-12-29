"""What a relic goes up into a window with that no hand reaches: a baker's long shovel, borne upright like a cross in a procession. Its board swings on the end of the shaft, so that it stays level however that leans, and an iron ball weighs against what lies on it."""
import numpy as np

import remains
from part import Prop, lathe, pole
from timber import beam

LONG = 2.80
"""How long the shaft is, from its foot to the pin its board swings on, in metres; the moves and the game go by the same (`pipeline/handling/peel.py`, `onFoot/home/peel.ts`)."""
REACHES, WIDE, THICK = 0.52, 0.34, 0.016
"""How far the board goes out from its pin, how wide it is and how thick, in metres: its top is where the pin is."""


def shaft() -> Prop:
    """The shaft alone, upright, its fork for the board's pin at its top."""
    parts = [pole([(0, 0, 0), (0.006, 0, LONG * 0.35), (-0.004, 0, LONG * 0.7), (0, 0, LONG - 0.07)], [0.023, 0.021, 0.019, 0.018], "pale_wood", 7, 2, seed=1, rough=0.05)]
    parts += [lathe([(0.026, LONG - 0.16), (0.027, LONG - 0.05), (0.020, LONG - 0.045)], "iron", 8, seed=2)]
    parts += [beam((side * 0.024, 0, LONG - 0.10), (side * 0.024, 0, LONG + 0.012), 0.030, 0.008, "iron", 3 + side, (side, 0, 0), bend=0, rough=0.02, cuts=0) for side in (-1, 1)]
    parts += [pole([(-0.034, 0, LONG), (0.034, 0, LONG)], [0.007, 0.007], "iron", 6, seed=6)]
    # Where the hands have been for years.
    parts += [remains.lashing((0, 0, high), (0, 0, 1), 0.021, 0.16, 7 + index, 6) for index, high in enumerate((0.75, 1.17))]
    return Prop(parts, 256, mud=0.1, moss=0.0, shade_reach=0.1, keeps_middle=True)


def board() -> Prop:
    """The board, level, its pin in the middle of the world and what lies on it out ahead."""
    across = WIDE / 2 * 0.96
    parts = [beam((0, -0.06, -THICK / 2), (0, -REACHES, -THICK / 2), WIDE, THICK, "pale_wood", 1, (0, 0, 1), bend=0, rough=0.012, cuts=1, narrow=0.94)]
    parts += [beam((x, y, -THICK - 0.004), (-x, y, -THICK - 0.004), 0.030, 0.008, "iron", 2 + index, (0, 0, 1), bend=0, rough=0.01, cuts=0) for index, (x, y) in enumerate(((-across, -0.12), (-across, -0.42)))]
    parts += [beam((0, 0.11, -0.012), (0, -0.44, -THICK - 0.010), 0.026, 0.014, "iron", 5, (0, 0, 1), bend=0, rough=0.02, cuts=1)]
    ball = [(0.052 * np.cos(angle), -0.020 + 0.052 * np.sin(angle)) for angle in np.linspace(-np.pi / 2, np.pi / 2, 7)]
    parts += [lathe(ball, "iron", 9, (0, 0.145, 0), seed=6)]
    # It is never on the ground: all of it is seen, from below too.
    return Prop(parts, 256, mud=0.0, moss=0.0, comes_apart=True, keeps_middle=True)


SHAPES = {"peel": shaft, "peel-board": board}
