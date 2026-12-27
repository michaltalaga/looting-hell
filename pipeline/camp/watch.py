"""The Bell of Alarms: a lookout on legs, and the bell that everyone hates."""
from collections.abc import Callable

import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, larger, lathe, pole, turned
from roofs import ridge_spikes
from tents import pennant
from things import hung, lantern, skulls
from timber import beam, boards, shingled
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked, old_door


RUNGS = 0.3066
"""How far apart a ladder's rungs are, in metres: two of them are a round of the move that climbs it (`pipeline/handling/climb.py`), and a loft lies as high as an even number of them."""
SLOPE = 0.2
"""How far a ladder goes in for each metre up: that move leans as much."""
STILES = 0.30
"""How far each side of a ladder is from its middle, in metres: whoever comes up steps between them onto the floor."""
ABOVE = 1.05
"""How far they go on over the floor, to hold on to, in metres."""
FLOOR = 0.07
"""How thick a loft's floor is, in metres."""
OPEN = 0.40
"""How far to either side of a ladder its rail is left open, in metres."""
HUNG_IN = 0.25
"""How far behind the middle of its loft a bell hangs, in metres: whoever comes up the ladder has to get by before it, and turn there."""


def bell(at: tuple[float, float, float], size: float, seed: int) -> list[Part]:
    """A great cracked bell hanging from this place, with its clapper."""
    shape = [(0.0, 0.0), (0.16, -0.02), (0.24, -0.10), (0.28, -0.34), (0.33, -0.56), (0.45, -0.74), (0.42, -0.76), (0.30, -0.60), (0.0, -0.30)]
    made = [lathe(shape[::-1], "bronze", 14, seed=seed, rough=0.02), pole([(0, 0, -0.3), (0.03, 0, -0.78)], [0.02, 0.055], "iron", 5, seed=seed + 1), beam((-0.10, 0, 0.04), (0.10, 0, 0.04), 0.12, 0.10, "iron", seed + 2, cuts=0)]
    return all_moved([larger(part, size) for part in made], at)


def legs(half: float, high: float, top_half: float, seed: int, foot: float = 0.0) -> list[Part]:
    """Four legs drawing together, braced crosswise on every side."""
    made = [beam((x * half, y * half, foot), (x * top_half, y * top_half, high), 0.22, 0.22, "dark_wood", seed + x + 3 * y, cuts=2, bend=0.008) for x in (-1, 1) for y in (-1, 1)]

    def at(x: float, y: float, share: float) -> tuple[float, float, float]:
        reach = half + (top_half - half) * share
        return (x * reach, y * reach, foot + (high - foot) * share)

    number = seed + 10
    for low, up in ((0.06, 0.50), (0.52, 0.96)):
        for one, other, out in (((-1, -1), (1, -1), FRONT), ((1, 1), (-1, 1), BACK), ((-1, 1), (-1, -1), LEFT), ((1, -1), (1, 1), RIGHT)):
            made += [beam(at(*one, low), at(*other, up), 0.13, 0.07, "wood", number, out, cuts=1), beam(at(*other, low), at(*one, up), 0.13, 0.07, "wood", number + 1, out, cuts=1), beam(at(*one, up), at(*other, up), 0.15, 0.10, "dark_wood", number + 2, out, cuts=1)]
            number += 3
    return made


def cap(z: float, half: float, tall: float, seed: int, paint: str = "shingle") -> list[Part]:
    """A steep four-sided roof with a spike on it."""
    made = []
    for index, turn in enumerate((0, 90, 180, 270)):
        slope = shingled(((-0.10, -0.06, z + tall), (0.10, -0.06, z + tall)), ((-half, -half, z), (half, -half, z)), 5, paint, seed + index * 7, 0.05, 6)
        made += all_moved(slope, turn=turned((0, 0, turn)))
    return made + [pole([(0, 0, z + tall - 0.2), (0.02, 0, z + tall + 0.9)], [0.06, 0.004], "iron", 5, seed=seed + 40)]


def ladder(x: float, edge: float, rungs: int, seed: int) -> list[Part]:
    """A ladder that somebody can climb, from the ground up to a floor so many rungs high whose edge is here, and on past it."""
    top = rungs * RUNGS
    y_at = lambda z: edge - FLOOR + (z - top) * SLOPE
    made = [beam((x + side * STILES, y_at(0), 0), (x + side * STILES, y_at(top + ABOVE), top + ABOVE), 0.07, 0.06, "wood", seed + side, bend=0, cuts=2) for side in (-1, 1)]
    # Whoever stands on a rung stands on its top.
    return made + [pole([(x + side * (STILES + 0.04), y_at(rung * RUNGS), rung * RUNGS - 0.024) for side in (-1, 1)], [0.024, 0.024], "pale_wood", 4, seed=seed + 2 + rung) for rung in range(1, rungs)]


def loft(rungs: int, half: float, post: float, seed: int, way_in: float) -> list[Part]:
    """A platform at the head of a ladder of so many rungs, with a rail round it but where that comes up, and the posts of its roof."""
    z = rungs * RUNGS - FLOOR / 2
    made = boards((-half, -half, z), (2 * half, 0, 0), (0, 2 * half, 0), 9, FLOOR, "wood", seed, 0.05, 0.05)
    made += [beam((-half, y, z - 0.10), (half, y, z - 0.10), 0.16, 0.14, "dark_wood", seed + 12 + index, cuts=1) for index, y in enumerate((-half * 0.8, half * 0.8))]
    made += [beam((x * half * 0.92, y * half * 0.92, z), (x * half * 0.90, y * half * 0.90, z + post), 0.15, 0.15, "dark_wood", seed + 20 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    for index, (turn, gone) in enumerate(((0, None), (90, 9), (180, 5), (270, 2))):
        aside = [-half + 2 * half * (n + 0.5) / 8 for n in range(8)]
        kept = [n for n in range(8) if (n != gone if turn else abs(aside[n] - way_in) > OPEN)]
        rail = [beam((aside[n], -half * 0.94, z - 0.02), (aside[n], -half * 0.96, z + 0.78 + 0.07 * ((n * 7) % 3)), 0.17, 0.04, "wood", seed + 30 + index * 10 + n, cuts=0, ends=("sawn", "sharp")) for n in kept]
        bars = [(-half, half)] if turn else [(-half, way_in - OPEN), (way_in + OPEN, half)]
        rail += [beam((start, -half * 0.90, z + 0.60), (end, -half * 0.90, z + 0.60), 0.10, 0.06, "dark_wood", seed + 70 + index + 10 * nth, cuts=1) for nth, (start, end) in enumerate(bars)]
        made += all_moved(rail, turn=turned((0, 0, turn)))
    return made


def firm(bend: Callable[[np.ndarray], np.ndarray], straight: Callable[[np.ndarray], np.ndarray], x: float, edge: float, rungs: int) -> Callable[[np.ndarray], np.ndarray]:
    """Bends a tower but for its ladder and its floor, which only lean along with it, so that whoever climbs it finds every rung where it should be."""
    floor = rungs * RUNGS

    def bent(points: np.ndarray) -> np.ndarray:
        off_ladder = np.maximum(np.abs(points[:, 0] - x) - STILES, points[:, 1] - edge)
        off_floor = np.abs(points[:, 2] - floor)
        loose = np.clip((np.minimum(off_ladder, off_floor) - 0.12) / 0.4, 0, 1)[:, None]
        return straight(points) * (1 - loose) + bend(points) * loose

    return bent


def bell_tower_1() -> Prop:
    """Legs, a ladder, a floor and a bell."""
    rungs, half = 14, 1.5
    floor = rungs * RUNGS
    parts = legs(1.35, floor - 0.1, 1.12, 11) + loft(rungs, half, 2.0, 60, 0.0) + cap(floor + 1.95, 1.72, 1.45, 150)
    parts += [beam((-1.4, HUNG_IN, floor + 1.92), (1.4, HUNG_IN, floor + 1.92), 0.18, 0.18, "dark_wood", 200, cuts=0), *bell((0, HUNG_IN, floor + 1.80), 1.1, 201), remains.rope([(0.05, HUNG_IN, floor + 0.98), (0.35, 1.0, floor + 0.25)], 0.02, 1, 204)]
    parts += ladder(0.0, -half, rungs, 210) + hung((-1.38, -1.42, floor + 1.95), lantern((0, 0, 0), 230), 0.18, 238)
    parts += pennant((0.02, 0, floor + 3.95), 1.0, 240) + skulls([(1.25, -1.6, 0.12), (1.5, -1.35, 0.12)], 242)
    parts += [remains.rag(((0.55, -half * 0.98 - 0.08, floor + 0.7), (1.2, -half * 0.98 - 0.08, floor + 0.7)), 1.6, "red_cloth", 246, 5, 5, 0.03, (0.05, -0.1, 0), 0.4, 0.05)]
    lean = (0.02, 0.0)
    return Prop(parts, 1024, firm(crooked(lean, 0.0, (0, 1), 1.5, 0.05, 41), crooked(lean, wander=0.0), 0.0, -half, rungs), mud=0.4, moss=0.25, shade_reach=0.6)


def bell_tower_2() -> Prop:
    """A stone foot with a guardroom, a taller loft, a bell cast from a cathedral's."""
    foot, stone, rungs, half, way_in = 1.75, 3.1, 20, 1.8, 0.62
    floor = rungs * RUNGS
    parts = [beam((0, 0, -0.1), (0, 0, stone), 2 * foot, 2 * foot, "great_masonry", 10, cuts=2, bend=0, rough=0.015, narrow=0.94, fineness=0.6)]
    parts += [beam((x * foot * 0.98, y * foot * 0.98, -0.1), (x * foot * 0.90, y * foot * 0.90, stone * 0.82), 0.52, 0.52, "rock", 14 + x + 3 * y, cuts=2, rough=0.05, narrow=0.7) for x in (-1, 1) for y in (-1, 1)]
    parts += old_door(-0.50, -foot - 0.02, 0.05, 0.95, 1.80, 20) + barred_window(foot - 0.02, 0.0, 1.75, 0.55, 0.6, RIGHT, 70, 2) + barred_window(-foot + 0.02, 0.0, 1.75, 0.55, 0.6, LEFT, 90, 1)
    parts += all_moved(legs(1.45, floor - stone - 0.05, 1.25, 110), (0, 0, stone - 0.05)) + loft(rungs, half, 2.35, 160, way_in) + cap(floor + 2.30, 2.02, 2.0, 250, "slate")
    parts += [beam((-1.65, HUNG_IN, floor + 2.25), (1.65, HUNG_IN, floor + 2.25), 0.22, 0.22, "dark_wood", 300, cuts=0), *bell((0, HUNG_IN, floor + 2.10), 1.6, 301), remains.rope([(0.05, HUNG_IN, floor + 0.88), (0.55, 1.15, floor + 0.25)], 0.025, 1, 304)]
    parts += ladder(way_in, -half, rungs, 310)
    parts += [part for x, seed in ((-1.66, 330), (1.66, 340)) for part in hung((x, -1.72, floor + 2.28), lantern((0, 0, 0), seed, 1.2), 0.2, seed + 8)]
    parts += pennant((0.02, 0, floor + 5.15), 1.4, 350) + skulls([(-1.3, -2.05, 0.13), (1.35, -2.0, 0.12), (1.62, -2.1, 0.12)], 352)
    parts += [remains.rag(((-1.35, -half * 0.98 - 0.08, floor + 0.7), (-0.35, -half * 0.98 - 0.08, floor + 0.7)), 2.4, "red_cloth", 356, 5, 6, 0.03, (0.05, -0.1, 0), 0.4, 0.05)]
    parts += [part for part in all_moved(remains.cage((0, 0, 0), 1.2, 0.55, 360), (2.35, -0.6, stone - 0.4))] + [beam((1.5, -0.5, stone + 0.02), (2.5, -0.6, stone + 0.15), 0.14, 0.14, "dark_wood", 370, cuts=0, ends=("sawn", "sharp"))]
    parts += ridge_spikes((-1.5, -1.62, stone + 0.02), (1.5, -1.62, stone + 0.02), 9, 0.3, 380)
    stains = (Stain("blood", (-0.50, -1.8, 0.9), (0.45, 0.3, 0.7)), Stain("soot", (1.25, -1.7, 2.3), (0.4, 0.3, 0.4)), Stain("blood", (2.35, -0.6, 2.0), (0.4, 0.4, 0.5)))
    lean = (-0.012, 0.0)
    return Prop(parts, 1024, firm(crooked(lean, 0.0, (0, 1), 1.8, 0.05, 43), crooked(lean, wander=0.0), way_in, -half, rungs), mud=0.5, moss=0.4, shade_reach=0.8, stains=stains)
