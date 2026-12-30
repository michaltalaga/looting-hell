"""The hanging cage by the gate of Hell as somebody lives in it who could leave whenever he liked."""
import numpy as np

import remains
from infernal.bits import bones, spikes
from infernal.torment import BARS, gibbet, hoop, in_the_air, upright
from part import Part, Prop, Stain, all_moved, pole, turned
from things import lantern

CAGE = (-0.55, 0.0)
"""The middle of the cage, from its post."""
DOOR = (6, 7)
"""The bars that are its door, to the front and the road; whoever lives there sits in it (`roadside.json`)."""
HINGE = DOOR[-1] + 1
OPENED = 158
"""How far the door is swung open, in degrees: clear of whoever sits in it, short of the post."""
LEAF = 0.085
"""The door is so much narrower than its opening on either side, as an angle round the cage."""
LINE = ((0.42, 2.30), (-1.62, 2.56))
"""The washing pole, thrust out between the bars from the one behind: how far to the right of the cage's middle, and how high, each end is."""


def tenants_cage() -> Prop:
    parts = [*gibbet(), *in_the_air(24, DOOR), *door(80), *washing(100)]
    parts += lantern((CAGE[0] + 0.12, 0.16, 3.08), 130, 0.62)
    # His lease, and what the last tenant left.
    parts += [remains.nail((0.76, -0.115, 2.60), (0, -1, 0), 0.03, 51), *remains.parchment((0.76, -0.125, 2.58), (0, -1, 0), 0.24, 0.42, 52)]
    parts += [remains.skull((-0.30, 0.30, 0.11), 0.23, (-24, 20, 30), False, 200, seed=55), *bones([((-0.86, 0.34, 0.03), (-0.60, 0.56, 0.03)), ((-0.46, 0.44, 0.03), (-0.20, 0.32, 0.03))], 0.020, 56), *spikes([((0.94, 0, 4.20), (1.02, 0, 4.36)), ((0.55, 0, 4.24), (0.53, 0, 4.38))], 0.02, 58)]
    return Prop(parts, 1024, mud=0.45, moss=0.35, shade_reach=0.4, stains=(Stain("blood", (-0.35, 0.3, 0.0), (0.45, 0.4, 0.06)),))


def door(seed: int) -> list[Part]:
    """The bars that make way for whoever goes in and out, with hoops of their own, swung out on the bar beside them."""
    first, last = BARS[DOOR[0] - 1] + LEAF, BARS[HINGE] - LEAF
    leaf = [upright(CAGE, turn, seed + index) for index, turn in enumerate((first, *(BARS[bar] for bar in DOOR), last))]
    leaf += [hoop((*CAGE, high), (first, last), seed + 10 + index) for index, high in enumerate((1.14, 1.62, 2.50, 3.04))]
    hinge = (CAGE[0] + 0.47 * np.cos(BARS[HINGE]), CAGE[1] + 0.47 * np.sin(BARS[HINGE]), 0)
    return all_moved(leaf, turn=turned((0, 0, OPENED)), about=hinge)


def washing(seed: int) -> list[Part]:
    """A shirt with its arms hanging and a pair of hose, on a pole out in the wind."""
    (start, low), (end, high) = LINE

    def on(place: float) -> tuple[float, float, float]:
        """On top of the pole, so far to the left of the cage's middle."""
        return (CAGE[0] - place, CAGE[1] - 0.03, low + (high - low) * (start + place) / (start - end))

    def hung(near: float, far: float, drop: float, paint: str, number: int, columns: int = 2, ragged: float = 0.06) -> Part:
        return remains.rag((on(far), on(near)), drop, paint, seed + number, columns, 5, 0.03, ragged=ragged, fold=0.03)

    shirt = [hung(0.80, 1.16, 0.58, "bandage", 1, 5, 0.10), hung(0.66, 0.80, 0.42, "bandage", 2), hung(1.16, 1.30, 0.44, "bandage", 3)]
    hose = [hung(1.36, 1.47, 0.66, "red_cloth", 4), hung(1.47, 1.58, 0.72, "red_cloth", 5)]
    tied = remains.lashing((CAGE[0] - 0.455, 0, on(0.455)[2]), (1, 0, 0), 0.030, 0.10, seed + 6)
    return [pole([(CAGE[0] + start, 0, low), (CAGE[0] - 0.4, 0, (low + high) / 2 - 0.02), (CAGE[0] + end, 0, high)], [0.024, 0.022, 0.018], "pale_wood", 6, 2, seed, 0.10), tied, *shirt, *hose]
