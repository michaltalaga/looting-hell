"""The bridge that carries the road over the stream, as crowded with things on stakes as Bruegel's is with people."""
import numpy as np

import remains
from forms import ball
from part import Part, Prop, Stain, panel, pole
from sculpted import sculpted
from timber import beam
from walls import RIGHT, facing

WIDE, LONG, RISE = 4.6, 8.4, 0.75
"""How wide and long the bridge is, and how much higher its middle is than its ends, in metres; the road runs along y."""


def deck_at(along: float) -> float:
    """How high the road lies on the bridge, this far from its middle."""
    return RISE * (1 - (2 * along / LONG) ** 2)


def bridge() -> Prop:
    """One low arch of rough stone, worn hollow by carts."""
    ys = np.linspace(-LONG / 2, LONG / 2, 9)
    span = 2.5
    arch = [(span * np.cos(turn), -1.75 + 1.75 * np.sin(turn)) for turn in np.linspace(0, np.pi, 9)]
    outline = [(-LONG / 2, -1.75), (-span, -1.75), *arch[::-1][1:-1], (span, -1.75), (LONG / 2, -1.75), *[(y, deck_at(y) + 0.05) for y in ys[::-1]]]
    parts: list[Part] = [panel(outline, 0.5, "great_masonry", (side * (WIDE / 2 - 0.2), 0, 0), facing(RIGHT), 2 + side) for side in (-1, 1)]
    parts += [beam((0, first - 0.03, deck_at(first)), (0, last + 0.03, deck_at(last)), WIDE - 0.4, 0.34, "cobbles", 10 + index, (0, 0, 1), 0, 0.01, 1) for index, (first, last) in enumerate(zip(ys[:-1], ys[1:]))]
    for side in (-1, 1):
        x = side * (WIDE / 2 - 0.15)
        parts += [beam((x, first, deck_at(first) + 0.42), (x, last, deck_at(last) + 0.42), 0.42, 0.80, "great_masonry", 20 + index + 10 * side, (0, 0, 1), 0.004, 0.05, 0) for index, (first, last) in enumerate(zip(ys[:-1], ys[1:])) if (index, side) != (5, 1)]
        for end in (-1, 1):
            spot = (x, end * (LONG / 2 - 0.1))
            parts.append(beam((*spot, -0.4), (*spot, 1.35), 0.72, 0.72, "great_masonry", 50 + side + 3 * end, cuts=1, rough=0.03, narrow=0.92))
            parts.append(beam((spot[0] - 0.44, spot[1], 1.42), (spot[0] + 0.44, spot[1], 1.42), 0.88, 0.16, "rock", 56 + side + 3 * end, (0, 0, 1), cuts=0, rough=0.06))
        parts += staked((x, -LONG / 2 + 0.1), 60 + side * 4)
    parts += [remains.skull((side * 2.05, LONG / 2 - 0.1, 1.72), 0.42, (-6, 0, 14 * side), side > 0, 240, seed=80 + side) for side in (-1, 1)]
    parts += remains.chain([(-2.15, -1.2, 0.65), (-2.5, -1.3, 0.0), (-2.5, -1.2, -1.0)], 0.16, 84)
    parts.append(remains.rag(((2.52, 0.1, 1.1), (2.52, 1.6, 1.0)), 1.5, "red_cloth", 86, 7, 5, 0.12, (0.15, 0.1, 0), 0.5, 0.08, (1, 0, 0)))
    parts.append(sculpted([ball((0, 0, 0), (0.6, 0.45, 0.3), ("prop",), "rock"), ball((0.55, 0.2, -0.05), (0.4, 0.35, 0.22), ("prop",), "rock", melt=0.05)], 0.08, 90, (2.1, 1.55, 0.55), seed=88))
    stains = (Stain("blood", (0.4, -0.8, 0.75), (1.1, 1.4, 0.3)), Stain("blood", (-2.0, -4.1, 1.2), (0.5, 0.5, 0.9)))
    return Prop(parts, 1024, mud=0.0, moss=0.5, shade_reach=0.7, stains=stains)


def staked(at: tuple[float, float], seed: int) -> list[Part]:
    """A head on a pike over the bridge's end, a prayer under it."""
    x, y = at
    lean = 0.12 * np.sign(x)
    made = [pole([(x, y, 1.4), (x + lean * 0.4, y, 2.4), (x + lean, y, 3.45)], [0.045, 0.042, 0.030], "dark_wood", 5, seed=seed, rough=0.08)]
    made.append(remains.skull((x + lean, y - 0.02, 3.35), 0.34, (-10, 6, 10 * np.sign(x)), True, 240, seed=seed + 1))
    made.append(remains.rag(((x + lean * 0.5 - 0.02, y - 0.05, 2.75), (x + lean * 0.5 + 0.62, y - 0.05, 2.85)), 0.8, "black_cloth", seed + 2, 5, 4, 0.05, (0.15, 0.1, 0), 0.6, 0.05, streams=True))
    return made
