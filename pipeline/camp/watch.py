"""The Bell of Alarms: a lookout on legs, and the bell that everyone hates."""
import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, larger, lathe, pole, turned
from roofs import ridge_spikes
from tents import pennant
from things import hung, lantern, skulls
from timber import beam, boards, shingled
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked, old_door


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


def ladder(x: float, foot: float, y_foot: float, y_top: float, top: float, seed: int) -> list[Part]:
    count = int((top - foot) / 0.36)
    made = [beam((x + side * 0.22, y_foot, foot), (x + side * 0.20, y_top, top), 0.075, 0.06, "wood", seed + side, cuts=2) for side in (-1, 1)]
    return made + [pole([(x - 0.25, y_foot + (y_top - y_foot) * share, foot + (top - foot) * share), (x + 0.25, y_foot + (y_top - y_foot) * share, foot + (top - foot) * share)], [0.024, 0.024], "pale_wood", 4, seed=seed + 3 + index) for index, share in enumerate(np.linspace(0.06, 0.96, count))]


def loft(z: float, half: float, post: float, seed: int) -> list[Part]:
    """A platform with a rail round it, and the posts of its roof."""
    made = boards((-half, -half, z), (2 * half, 0, 0), (0, 2 * half, 0), 9, 0.07, "wood", seed, 0.05, 0.05)
    made += [beam((-half, y, z - 0.10), (half, y, z - 0.10), 0.16, 0.14, "dark_wood", seed + 12 + index, cuts=1) for index, y in enumerate((-half * 0.8, half * 0.8))]
    made += [beam((x * half * 0.92, y * half * 0.92, z), (x * half * 0.90, y * half * 0.90, z + post), 0.15, 0.15, "dark_wood", seed + 20 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    for index, (turn, gone) in enumerate(((0, 3), (90, 9), (180, 5), (270, 2))):
        rail = [beam((-half + 2 * half * (n + 0.5) / 8, -half * 0.94, z - 0.02), (-half + 2 * half * (n + 0.5) / 8, -half * 0.96, z + 0.78 + 0.07 * ((n * 7) % 3)), 0.17, 0.04, "wood", seed + 30 + index * 10 + n, cuts=0, ends=("sawn", "sharp")) for n in range(8) if n != gone]
        made += all_moved([*rail, beam((-half, -half * 0.90, z + 0.60), (half, -half * 0.90, z + 0.60), 0.10, 0.06, "dark_wood", seed + 70 + index, cuts=1)], turn=turned((0, 0, turn)))
    return made


def bell_tower_1() -> Prop:
    """Legs, a ladder, a floor and a bell."""
    parts = legs(1.35, 4.2, 0.98, 11) + loft(4.25, 1.25, 1.75, 60) + cap(5.95, 1.45, 1.35, 150)
    parts += [beam((-1.2, 0, 5.92), (1.2, 0, 5.92), 0.18, 0.18, "dark_wood", 200, cuts=0), *bell((0, 0, 5.80), 1.15, 201), remains.rope([(0.05, 0, 4.95), (0.35, -0.7, 4.5)], 0.02, 1, 204)]
    parts += ladder(0.0, 0.0, -2.35, -1.15, 4.35, 210) + hung((-1.15, -1.2, 5.9), lantern((0, 0, 0), 230), 0.18, 238)
    parts += pennant((0.02, 0, 7.9), 1.0, 240) + skulls([(1.25, -1.6, 0.12), (1.5, -1.35, 0.12)], 242)
    parts += [remains.rag(((0.35, -1.28, 4.95), (1.0, -1.28, 4.95)), 1.6, "red_cloth", 246, 5, 5, 0.03, (0.05, -0.1, 0), 0.4, 0.05)]
    return Prop(parts, 1024, crooked((0.02, 0.0), 0.0, (0, 1), 1.5, 0.05, 41), mud=0.4, moss=0.25, shade_reach=0.6)


def bell_tower_2() -> Prop:
    """A stone foot with a guardroom, a taller loft, a bell cast from a cathedral's."""
    half, stone = 1.75, 3.1
    parts = [beam((0, 0, -0.1), (0, 0, stone), 2 * half, 2 * half, "great_masonry", 10, cuts=2, bend=0, rough=0.015, narrow=0.94, fineness=0.6)]
    parts += [beam((x * half * 0.98, y * half * 0.98, -0.1), (x * half * 0.90, y * half * 0.90, stone * 0.82), 0.52, 0.52, "rock", 14 + x + 3 * y, cuts=2, rough=0.05, narrow=0.7) for x in (-1, 1) for y in (-1, 1)]
    parts += old_door(-0.35, -half - 0.02, 0.05, 0.95, 1.80, 20) + barred_window(0.95, -half + 0.03, 1.75, 0.50, 0.55, FRONT, 50, 1) + barred_window(half - 0.02, 0.0, 1.75, 0.55, 0.6, RIGHT, 70, 2) + barred_window(-half + 0.02, 0.0, 1.75, 0.55, 0.6, LEFT, 90, 1)
    parts += all_moved(legs(1.45, 3.0, 1.10, 110), (0, 0, stone - 0.05)) + loft(stone + 3.0, 1.45, 2.1, 160) + cap(stone + 5.05, 1.70, 2.0, 250, "slate")
    parts += [beam((-1.35, 0, stone + 5.0), (1.35, 0, stone + 5.0), 0.22, 0.22, "dark_wood", 300, cuts=0), *bell((0, 0, stone + 4.85), 1.75, 301), remains.rope([(0.05, 0, stone + 3.5), (0.55, -0.9, stone + 3.1)], 0.025, 1, 304)]
    parts += ladder(0.55, stone, -1.65, -1.40, stone + 3.05, 310)
    parts += [part for x, seed in ((-1.35, 330), (1.35, 340)) for part in hung((x, -1.45, stone + 5.0), lantern((0, 0, 0), seed, 1.2), 0.2, seed + 8)]
    parts += pennant((0.02, 0, stone + 7.9), 1.4, 350) + skulls([(-1.2, -2.05, 0.13), (0.45, -2.0, 0.12), (0.72, -2.1, 0.12)], 352)
    parts += [remains.rag(((x, -1.49, stone + 3.75), (x + 0.75, -1.49, stone + 3.75)), 2.4, "red_cloth", 356 + index, 5, 6, 0.03, (0.05, -0.1, 0), 0.4, 0.05) for index, x in enumerate((-1.15, 0.65))]
    parts += [part for part in all_moved(remains.cage((0, 0, 0), 1.2, 0.55, 360), (2.35, -0.6, stone - 0.4))] + [beam((1.5, -0.5, stone + 0.02), (2.5, -0.6, stone + 0.15), 0.14, 0.14, "dark_wood", 370, cuts=0, ends=("sawn", "sharp"))]
    parts += ridge_spikes((-1.5, -1.62, stone + 0.02), (1.5, -1.62, stone + 0.02), 9, 0.3, 380)
    stains = (Stain("blood", (-0.35, -1.8, 0.9), (0.45, 0.3, 0.7)), Stain("soot", (0.95, -1.7, 2.3), (0.4, 0.3, 0.4)), Stain("blood", (2.35, -0.6, 2.0), (0.4, 0.4, 0.5)))
    return Prop(parts, 1024, crooked((-0.012, 0.0), 0.0, (0, 1), 1.8, 0.05, 43), mud=0.5, moss=0.4, shade_reach=0.8, stains=stains)
