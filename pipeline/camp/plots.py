"""Plots by the road before there is a building on them: one staked out, and one being built on."""
from goods import chest
from part import Part, Prop, Stain
from remains import rag, rope, skull
from things import lantern_post
from timber import beam, boards

HALF = (2.3, 1.7)
"""Half a plot's width and depth, in metres."""


def stakes(high: float, seed: int) -> list[Part]:
    """A stake at each corner and in the middle of the back, with rope sagging between them; the front is left open."""
    x, y = HALF
    places = [(-x, -y), (-x, y), (0.1, y + 0.05), (x, y), (x, -y)]
    made = [beam((a, b, -0.1), (a + 0.06 * (-1) ** index, b, high + 0.08 * (index % 3)), 0.10, 0.10, "dark_wood", seed + index, cuts=1, bend=0.03, ends=("sawn", "sharp")) for index, (a, b) in enumerate(places)]
    for index, ((a, b), (c, d)) in enumerate(zip(places, places[1:])):
        top = high * 0.82
        made.append(rope([(a, b, top), ((a + c) / 2, (b + d) / 2, top - 0.22), (c, d, top)], 0.016, 2, seed + 10 + index))
        made.append(rag(((a + (c - a) * 0.42, b + (d - b) * 0.42, top - 0.17), (a + (c - a) * 0.52, b + (d - b) * 0.52, top - 0.19)), 0.26, "red_cloth", seed + 20 + index, 3, 3, 0.02))
    return made


def planks(at: tuple[float, float], count: int, seed: int, long: float = 2.0) -> list[Part]:
    """Planks in a heap, crossed so that they dry."""
    x, y = at
    made = [beam((x + side * long * 0.3, y - 0.45, 0.05), (x + side * long * 0.3, y + 0.45, 0.05), 0.10, 0.10, "dark_wood", seed + 1 + side, cuts=0) for side in (-1, 1)]
    return made + [beam((x - long / 2 + 0.07 * (index % 3), y - 0.32 + 0.22 * (index % 4), 0.14 + 0.07 * (index // 4)), (x + long / 2 - 0.05 * (index % 2), y - 0.30 + 0.22 * (index % 4), 0.14 + 0.07 * (index // 4)), 0.19, 0.055, "wood", seed + 4 + index, (0, 0, 1), cuts=1) for index in range(count)]


def empty_plot() -> Prop:
    """Staked out and roped off, with a sign nobody has written on."""
    parts = stakes(0.95, 10) + planks((0.9, 0.7), 7, 60)
    parts += [beam((-1.5, -1.25, 0), (-1.46, -1.25, 1.35), 0.10, 0.10, "dark_wood", 90, cuts=1, ends=("sawn", "sharp"))]
    parts += boards((-1.95, -1.33, 0.86), (0.95, 0, 0.05), (0, 0, 0.42), 2, 0.03, "wood", 92) + [skull((-1.47, -1.27, 1.42), 0.22, (0, 0, 10), False, 180, seed=96)]
    return Prop(parts, 512, mud=0.5, shade_reach=0.35)


def building_site() -> Prop:
    """A frame of raw timber with a ladder up it, half its floor laid."""
    x, y = 1.75, 1.25
    floor, top = 2.15, 3.7
    parts: list[Part] = []
    for index, (a, b) in enumerate(((-x, -y), (x, -y), (x, y), (-x, y))):
        parts.append(beam((a, b, -0.1), (a, b, top if index != 1 else top - 0.9), 0.17, 0.17, "wood", 10 + index, cuts=2, ends=("sawn", "broken" if index == 1 else "sawn")))
    for high, seed in ((floor, 20), (top - 0.12, 30)):
        parts += [beam((-x - 0.2, side * y, high), (x + 0.2 if high == floor or side > 0 else 0.3, side * y, high), 0.15, 0.13, "wood", seed + side + 1, cuts=2) for side in (-1, 1)]
        parts += [beam((side * x, -y - 0.15, high - 0.13), (side * x, y + 0.15, high - 0.13), 0.14, 0.12, "wood", seed + 4 + side, cuts=1) for side in (-1, 1) if high == floor or side < 0]
    parts += [beam((side * x, -y, 0.9), (side * (x - 0.95), -y, floor - 0.08), 0.11, 0.10, "wood", 40 + side, cuts=1) for side in (-1, 1)]
    parts += [beam((-x + 0.05 + 0.26 * index, -y - 0.1, floor + 0.09), (-x + 0.05 + 0.26 * index, y + 0.1 - 0.35 * (index % 3 == 1), floor + 0.09), 0.22, 0.045, "wood", 50 + index, (0, 0, 1), cuts=1) for index in range(8)]
    ladder = [((side * 0.21 + 1.0, -y - 0.95, 0), (side * 0.19 + 1.0, -y - 0.12, 2.75)) for side in (-1, 1)]
    parts += [beam(foot, head, 0.07, 0.07, "dark_wood", 70 + index, cuts=0) for index, (foot, head) in enumerate(ladder)]
    parts += [beam((0.78, -y - 0.95 + 0.83 * share, 2.75 * share), (1.22, -y - 0.95 + 0.83 * share, 2.75 * share), 0.05, 0.05, "wood", 74 + index, cuts=0) for index, share in enumerate((0.12, 0.26, 0.40, 0.54, 0.68, 0.82))]
    parts += planks((-0.5, -y - 0.75), 6, 90, 1.8) + chest((-1.95, -y - 0.55, 0), 20, 110, 0.6) + lantern_post((-2.35, -1.0), 2.0, 120)
    parts.append(rag(((-x, -y - 0.1, top - 0.2), (0.2, -y - 0.1, top - 0.22)), 1.05, "sacking", 130, 8, 5, 0.12))
    return Prop(parts, 1024, mud=0.45, shade_reach=0.5, stains=(Stain("blood", (-0.9, -y - 0.75, 0.2), (0.4, 0.4, 0.2)),))
