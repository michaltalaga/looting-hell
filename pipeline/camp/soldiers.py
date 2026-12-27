"""What the Landsknechts bring with them: tents in rows, a sutler to rob them, a yard to be shouted at in, and an inn they have taken over."""
import numpy as np

import remains
from forms import limb
from goods import chest
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, sheet, turned
from sculpted import sculpted
from tavern import chimney_stack, hall, merry
from tents import banner, cloth_between, pavilion, ridge_tent
from things import CLAY, bench, candles, halberd, ham, hung, keg, lantern, lantern_post, rack, skulls, table, tankard
from timber import beam, boards, shingled, wheel
from walls import FRONT, LEFT, RIGHT, barred_window, crooked, facing, lancet, old_door


def wagon(at: tuple[float, float], turn: float, seed: int, cover: str = "sailcloth", long: float = 3.4) -> list[Part]:
    """A four-wheeled wagon with a hooped cover, its length across, its tail to the right."""
    half, deep, floor = long / 2, 0.85, 1.05
    made = boards((-half, -deep, floor), (0, 2 * deep, 0), (long, 0, 0), 6, 0.06, "wood", seed)
    for side in (-1, 1):
        made += [beam((-half, side * (deep + 0.02), floor + 0.17 + 0.25 * row), (half, side * (deep + 0.04), floor + 0.17 + 0.25 * row), 0.23, 0.05, "wood", seed + 10 + row + side, (0, side, 0), cuts=1) for row in range(2)]
        made += [beam((x, side * (deep + 0.06), floor - 0.1), (x, side * (deep + 0.10), floor + 0.72), 0.09, 0.07, "dark_wood", seed + 16 + index + 5 * side, (0, side, 0), cuts=0) for index, x in enumerate(np.linspace(-half + 0.1, half - 0.1, 4))]
        made += [part for index, (x, radius) in enumerate(((-half * 0.62, 0.52), (half * 0.62, 0.66))) for part in wheel((x, side * (deep + 0.24), radius), radius, (0, side, 0.03), 8, 0.09, seed + 30 + index * 12 + side * 5, broken=(2,) if (index, side) == (1, -1) else ())]
    made += [beam((x, -deep - 0.3, radius), (x, deep + 0.3, radius), 0.13, 0.13, "dark_wood", seed + 60 + index, (0, 0, 1), cuts=0) for index, (x, radius) in enumerate(((-half * 0.62, 0.52), (half * 0.62, 0.66)))]
    made += [beam((-half * 0.9, y, floor - 0.12), (half * 0.9, y, floor - 0.12), 0.13, 0.14, "dark_wood", seed + 63 + index, cuts=0) for index, y in enumerate((-0.45, 0.45))]
    turns = np.linspace(0, np.pi, 10)
    columns, rows = 9, len(turns) - 1
    surface, flat = np.zeros((rows + 1, columns, 3), np.float32), np.zeros((rows + 1, columns, 3), np.float32)
    for row, column in np.ndindex(rows + 1, columns):
        x = -half - 0.12 + (long + 0.24) * column / (columns - 1)
        hoop = 1.0 - 0.055 * (column % 2)
        surface[row, column] = (x, -np.cos(turns[row]) * (deep + 0.10) * hoop, floor + 0.52 + np.sin(turns[row]) * 1.42 * hoop)
        flat[row, column] = (row * 0.36, x, 0)
    made.append(sheet(surface, flat, cover, seed=seed + 70))
    return all_moved(made, (*at, 0), turned((0, 0, turn)))


def sutler_1() -> Prop:
    """One wagon with its side let down for a counter."""
    parts = wagon((0, 0.55), 0, 10) + boards((-1.35, -1.05, 1.02), (0, 0.62, 0), (2.5, 0, 0), 3, 0.06, "wood", 100) + [beam((x, -0.95, 0), (x, -0.95, 1.0), 0.09, 0.09, "dark_wood", 104 + index, cuts=0) for index, x in enumerate((-1.25, 1.05))]
    parts += [cloth_between([(x, -0.42, 2.35) for x in np.linspace(-1.5, 1.3, 8)], [(x, -1.65, 2.05) for x in np.linspace(-1.55, 1.35, 8)], "red_stripes", 110, 3, 0.05, 0.1)] + [beam((x, -1.6, 0), (x, -1.6, 2.15), 0.08, 0.08, "dark_wood", 112 + index, cuts=1, ends=("sawn", "sharp")) for index, x in enumerate((-1.5, 1.3))]
    parts += [part for index, x in enumerate((-1.0, -0.62)) for part in keg((x, -0.75, 1.05), 120 + 10 * index, True, 0, 0.7)] + [part for index, x in enumerate((0.0, 0.25, 0.55)) for part in tankard((x, -0.85, 1.08), 142 + 2 * index)] + candles([(0.85, -0.75, 1.08)], 150)
    parts += [part for index, x in enumerate((-0.9, -0.35, 0.8)) for part in hung((x, -1.55, 2.08), ham(152 + index, 0.85), 0.10, 156 + index)] + keg((1.75, -1.05, 0), 160) + keg((2.1, -0.75, 0), 170) + keg((1.9, -0.95, 0.63), 180, True, -15)
    parts += hung((1.3, -1.65, 2.1), lantern((0, 0, 0), 190), 0.1, 198) + skulls([(-1.65, -1.55, 0.12)], 200) + chest((-1.95, -0.75, 0), 20, 204, 0.75)
    return Prop(parts, 1024, mud=0.5, moss=0.05, shade_reach=0.5)


def sutler_2() -> Prop:
    """Two wagons drawn into a corner, a big awning between, benches under it."""
    parts = wagon((-0.6, 1.35), 0, 10, "sailcloth", 3.8) + wagon((2.55, -0.05), 78, 100, "gold_stripes", 3.0)
    parts += boards((-2.25, -0.30, 1.02), (0, 0.66, 0), (3.2, 0, 0), 3, 0.06, "wood", 190) + boards((-2.2, -0.24, 0.05), (3.1, 0, 0), (0, 0, 0.95), 14, 0.04, "dark_wood", 194, 0.04, 0.08)
    parts += [cloth_between([(x, 0.35, 2.75) for x in np.linspace(-2.8, 1.4, 11)], [(x, -2.0, 2.2) for x in np.linspace(-2.85, 1.45, 11)], "red_stripes", 230, 4, 0.07, 0.1)] + [beam((x, -1.92, 0), (x, -1.92, 2.35), 0.10, 0.10, "dark_wood", 232 + index, cuts=1, ends=("sawn", "sharp")) for index, x in enumerate((-2.75, -0.7, 1.35))]
    parts += [part for index, x in enumerate((-1.9, -1.45, -1.0)) for part in keg((x, 0.05, 1.05), 240 + 10 * index, True, 0, 0.8)] + [part for index, x in enumerate((-0.4, -0.1, 0.3, 0.6)) for part in tankard((x, -0.05, 1.08), 272 + 2 * index)] + candles([(0.8, 0.05, 1.08), (-0.6, 0.12, 1.08)], 282)
    parts += [part for index, x in enumerate((-2.3, -1.7, -0.2, 0.5)) for part in hung((x, -1.88, 2.28), ham(286 + index, 0.95), 0.10, 292 + index)] + merry(-1.2, -1.65, 300) + banner((-3.15, -0.4), 4.2, 1.1, 2.1, "gold_stripes", 350)
    parts += keg((-3.1, 0.6, 0), 360) + keg((-2.75, 0.85, 0), 370) + chest((1.35, -0.9, 0), -30, 380, 0.95, True) + hung((-0.7, -1.95, 2.3), lantern((0, 0, 0), 395, 1.2), 0.1, 398) + skulls([(-2.6, -2.05, 0.12), (1.55, -1.95, 0.12)], 400)
    return Prop(parts, 1024, mud=0.5, moss=0.05, shade_reach=0.6)


def tents_1() -> Prop:
    """Two tents, a stack of halberds between them."""
    parts = ridge_tent((-1.35, 0.35), 1.05, 1.35, 0.85, 2.2, "red_stripes", 10, True, False) + ridge_tent((1.45, 0.55), 1.05, 1.35, 0.85, 2.15, "sailcloth", 60, False, False)
    parts += stacked((0.05, -1.05), 110) + [part for part in keg((-0.05, -0.05, 0), 130)] + bench((-1.4, -1.65), 1.2, 140, 8) + skulls([(0.45, -1.6, 0.12)], 146) + hung((-1.35, -1.12, 2.15), lantern((0, 0, 0), 150, 0.9), 0.25, 158)
    parts += [remains.rag(((1.0, -0.95, 1.5), (1.9, -0.95, 1.45)), 0.5, "black_cloth", 160, 5, 3, 0.05)]
    return Prop(parts, 1024, mud=0.5, moss=0.05, shade_reach=0.6)


def stacked(at: tuple[float, float], seed: int, count: int = 5) -> list[Part]:
    """Halberds stood together in a cone, a helmet left on one."""
    made = []
    for index, turn in enumerate(np.linspace(0, 2 * np.pi, count, endpoint=False)):
        made += halberd((0.62 * np.cos(turn), 0.62 * np.sin(turn), 0), (-0.10 * np.cos(turn), -0.10 * np.sin(turn), 1.95 + 0.05 * (index % 2)), seed + index * 4)
    return all_moved(made, (*at, 0))


def tents_2() -> Prop:
    """A captain's pavilion with the tents of his men about it."""
    parts = pavilion((0.0, 1.0), 1.75, 1.75, 3.9, "gold_stripes", 10) + ridge_tent((-2.75, 0.15), 1.05, 1.45, 0.85, 2.25, "red_stripes", 70, True, False) + ridge_tent((2.75, 0.25), 1.05, 1.45, 0.85, 2.2, "sailcloth", 120, True, False)
    parts += stacked((-1.35, -1.35), 170, 6) + rack((1.55, -1.25), 1.5, 5, 200, -8) + banner((-1.05, -0.95), 4.6, 1.15, 1.8, "red_stripes", 240)
    parts += table((0.25, -1.55), 1.3, 250, 0.65, 0.74, 6) + [part for x in (-0.2, 0.5) for part in tankard((x, -1.6, 0.79), 270 + int(x * 10))] + candles([(0.15, -1.5, 0.79)], 276) + chest((-0.55, -0.75, 0), 12, 280, 0.8)
    parts += lantern_post((3.35, -1.65), 2.5, 300, -1) + skulls([(-2.2, -1.75, 0.12), (2.3, -1.7, 0.12)], 310) + keg((-3.85, -1.0, 0), 316) + keg((-3.6, -1.3, 0), 326)
    return Prop(parts, 1024, mud=0.5, moss=0.05, shade_reach=0.7)


def target(at: tuple[float, float], seed: int, size: float = 1.0) -> list[Part]:
    """A straw butt on an easel, full of holes, a painted demon's face where its middle was."""
    x, y = at
    made = [lathe([(0.0, -0.13), (0.55 * size, -0.12), (0.60 * size, 0.0), (0.55 * size, 0.12), (0.0, 0.13)], "thatch", 14, (0, 0, 1.15), turned((82, 0, 0)), seed, 0.03)]
    made += [lathe([(0.0, 0.0), (radius * size, 0.0), (radius * size, 0.02), (0.0, 0.02)], paint, 12, (0, -0.135 - 0.012 * index, 1.17), turned((82, 0, 0)), seed + 1 + index) for index, (radius, paint) in enumerate(((0.40, "red_cloth"), (0.27, "cloth"), (0.13, "gore")))]
    made += [beam((side * 0.55, 0.05, 0), (side * 0.10, 0.12, 1.95), 0.09, 0.08, "dark_wood", seed + 5 + side, cuts=1) for side in (-1, 1)] + [beam((0, 0.75, 0), (0, 0.15, 1.85), 0.08, 0.08, "dark_wood", seed + 8, cuts=0)]
    return all_moved(made, (x, y, 0))


def dummy(at: tuple[float, float], seed: int, armoured: bool = False) -> list[Part]:
    """A sack stuffed with straw on a post, hacked open; an armoured one wears a dead man's hat."""
    made = [beam((0, 0, 0), (0.02, 0, 1.95), 0.13, 0.13, "dark_wood", seed, cuts=2), beam((-0.62, 0, 1.42), (0.62, 0, 1.46), 0.09, 0.09, "dark_wood", seed + 1, cuts=1)]
    made.append(sculpted([limb([(0, 0, 0.72), (0, 0, 1.05), (0, 0, 1.42)], [0.20, 0.27, 0.22], CLAY, "sacking"), limb([(0, 0, 1.45), (0.01, -0.02, 1.78)], [0.09, 0.15], CLAY, "sacking", melt=0.05)], 0.05, 260, seed=seed + 2))
    made += [lathe([(0.24, 0.0), (0.22, 0.08), (0.10, 0.14)], "rope", 9, (0, 0, 0.98), seed=seed + 3, rough=0.08)]
    if armoured:
        made.append(lathe([(0.29, 0.0), (0.17, 0.05), (0.16, 0.16), (0.08, 0.25), (0.0, 0.26)], "iron", 10, (0.01, -0.02, 1.80), turned((-6, 4, 0)), seed + 4, 0.03))
    return all_moved(made, (*at, 0), turned((0, 0, 12 if armoured else -8)))


def yard_fence(points: list[tuple[float, float]], seed: int) -> list[Part]:
    made = []
    for index, (one, other) in enumerate(zip(points[:-1], points[1:])):
        way = np.array(other) - np.array(one)
        out = (way[1], -way[0], 0)
        made += [beam((*one, 0), (*one, 1.12), 0.14, 0.14, "dark_wood", seed + index * 5, cuts=1, ends=("sawn", "sharp"))] + [beam((*one, high), (*other, high + 0.03), 0.14, 0.05, "wood", seed + index * 5 + 1 + row, out, cuts=1) for row, high in enumerate((0.45, 0.88))]
    return made + [beam((*points[-1], 0), (*points[-1], 1.12), 0.14, 0.14, "dark_wood", seed + 90, cuts=1, ends=("sawn", "sharp"))]


def drill_1() -> Prop:
    """A trodden square, two men of straw and something to hit them with."""
    parts = yard_fence([(-2.4, -0.9), (-2.45, 1.5), (0.0, 1.65), (2.45, 1.5), (2.4, -0.9)], 10) + dummy((-1.0, 0.35), 110) + dummy((0.55, 0.65), 120, True) + rack((1.75, 0.1), 1.0, 3, 130, -70)
    parts += target((-1.95, 1.0), 160, 0.8) + skulls([(-0.55, -0.35, 0.12), (0.2, 0.1, 0.12)], 170) + drum((1.55, -1.15), 176) + banner((2.35, -1.15), 3.4, 0.85, 1.6, "red_stripes", 180)
    stains = (Stain("blood", (-1.0, 0.25, 1.1), (0.3, 0.3, 0.5)),)
    return Prop(parts, 1024, mud=0.55, moss=0.1, shade_reach=0.5, stains=stains)


def drum(at: tuple[float, float], seed: int) -> list[Part]:
    """A side drum as big as a barrel, painted in the band's colours."""
    made = [lathe([(0.0, 0.0), (0.34, 0.0), (0.34, 0.62), (0.0, 0.62)], "red_cloth", 14, seed=seed), *[lathe([(0.36, high), (0.37, high + 0.07), (0.35, high + 0.07)], "gilt", 14, seed=seed + 1 + index) for index, high in enumerate((0.0, 0.55))], lathe([(0.0, 0.625), (0.33, 0.625), (0.33, 0.60)], "cloth", 14, seed=seed + 3)]
    made += [pole([(0.35 * np.cos(turn), 0.35 * np.sin(turn), 0.05), (0.35 * np.cos(turn + 0.22), 0.35 * np.sin(turn + 0.22), 0.57)], [0.010, 0.010], "rope", 3, seed=seed + 4) for turn in np.linspace(0, 2 * np.pi, 12, endpoint=False)]
    made += [pole([(-0.25, -0.05 + 0.1 * side, 0.645), (0.20, 0.06 * side, 0.66)], [0.012, 0.018], "pale_wood", 4, seed=seed + 20 + side) for side in (-1, 1)]
    return all_moved(made, (*at, 0), turned((0, 0, 20)))


def drill_2() -> Prop:
    """A proper yard: a sergeant's platform, a turning quintain, butts for the guns."""
    parts = yard_fence([(-3.3, -1.0), (-3.35, 1.9), (-1.1, 2.1), (1.2, 2.1), (3.35, 1.9), (3.3, -1.0)], 10) + dummy((-1.6, 0.2), 110) + dummy((-0.55, 0.75), 120, True) + dummy((0.45, 0.25), 130) + rack((2.75, 0.2), 1.6, 5, 140, -78)
    parts += target((-2.65, 1.35), 170) + target((-1.35, 1.75), 180, 0.85)
    parts += boards((0.95, 0.95, 0.95), (1.55, 0, 0), (0, 1.1, 0), 6, 0.06, "wood", 190) + [beam((x, y, 0), (x, y, 0.95 if y < 1.5 else 1.95), 0.14, 0.14, "dark_wood", 200 + index, cuts=1) for index, (x, y) in enumerate(((1.0, 1.0), (2.45, 1.0), (1.0, 2.0), (2.45, 2.0)))] + [beam((0.95, 2.0, 1.85), (2.5, 2.0, 1.85), 0.12, 0.08, "dark_wood", 205, cuts=1)] + [beam((1.2, 0.95 - 0.24 * step, 0.75 - 0.25 * step), (1.75, 0.95 - 0.24 * step, 0.75 - 0.25 * step), 0.24, 0.07, "wood", 206 + step, (0, 0, 1), cuts=0) for step in range(3)]
    # The quintain: hit its shield and it hits back.
    parts += [beam((1.45, -0.65, 0), (1.45, -0.65, 2.1), 0.17, 0.17, "dark_wood", 212, cuts=2), beam((0.65, -0.75, 2.12), (2.25, -0.55, 2.14), 0.13, 0.11, "dark_wood", 213, cuts=1), panel([(-0.22, 0.05), (0, -0.32), (0.22, 0.05), (0.22, 0.32), (-0.22, 0.32)], 0.05, "red_cloth", (0.72, -0.85, 1.8), facing(FRONT), 214), *remains.chain([(2.2, -0.56, 2.1), (2.2, -0.56, 1.55)], 0.10, 215), lathe([(0.0, -0.17), (0.14, -0.10), (0.17, 0.0), (0.14, 0.10), (0.0, 0.17)], "sacking", 8, (2.2, -0.56, 1.38), seed=218)]
    parts += drum((-0.25, -1.05), 220) + banner((3.35, -1.35), 4.4, 1.05, 2.1, "gold_stripes", 240) + banner((-3.35, -1.35), 4.4, 1.05, 2.1, "red_stripes", 246) + skulls([(-1.1, -0.45, 0.12), (0.8, 0.0, 0.12), (-0.2, 0.25, 0.12)], 250)
    stains = (Stain("blood", (-1.6, 0.1, 1.1), (0.3, 0.3, 0.5)), Stain("blood", (0.45, 0.1, 1.2), (0.3, 0.3, 0.4)))
    return Prop(parts, 1024, mud=0.55, moss=0.1, shade_reach=0.6, stains=stains)


def tap_house() -> Prop:
    """The inn they took over: its ground floor open to the street, casks in the dark, somebody's helmet for a sign."""
    parts = hall(3.6, 2.0, 0.6, 5.0, 7.6, 10, 2.2, ((2, 3), (3, 3)))
    # The front of the ground floor is posts and a counter; behind them burns a light.
    parts += [beam((-3.0, 0.10, 1.55), (3.0, 0.10, 1.55), 2.0, 0.05, "ember", 90, cuts=0, bend=0, rough=0)] + [beam((x, -0.05, 0), (x, -0.05, 2.75), 0.26, 0.26, "dark_wood", 92 + index, cuts=2) for index, x in enumerate((-3.4, -1.75, 0.0, 1.75, 3.4))] + [beam((-3.8, -0.05, 2.75), (3.8, -0.05, 2.75), 0.28, 0.30, "dark_wood", 98, cuts=2)]
    parts += [beam((x + side * 0.12, -0.05, 2.0), (x + side * 0.62, -0.05, 2.62), 0.14, 0.14, "dark_wood", 100 + index * 2 + side, cuts=0) for index, x in enumerate((-1.75, 0.0, 1.75)) for side in (-1, 1)]
    parts += boards((-3.3, -0.62, 1.05), (0, 0.6, 0), (3.2, 0, 0), 3, 0.07, "wood", 110) + boards((-3.25, -0.55, 0.05), (3.1, 0, 0), (0, 0, 1.0), 13, 0.04, "dark_wood", 114, 0.04, 0.08)
    parts += [part for index, x in enumerate((-2.9, -2.35, -1.2, -0.6)) for part in tankard((x, -0.35, 1.09), 132 + index * 2)] + candles([(-1.75, -0.4, 1.09), (-0.35, -0.3, 1.09)], 142) + [part for index, x in enumerate((0.75, 1.35)) for part in keg((x, -0.05, 0), 150 + index * 10, False, 0, 1.6)] + keg((1.05, -0.12, 1.02), 170, True, 6, 1.1)
    parts += old_door(2.6, -0.02, 0.05, 1.05, 1.95, 180) + [part for index, x in enumerate((-2.4, -0.8, 0.8, 2.4)) for part in lancet((x, 0.05, 4.05), FRONT, 0.62, 1.15, 200 + index * 5, "blood_glass")]
    parts += [part for side, seed in ((LEFT, 230), (RIGHT, 250)) for part in lancet((side[0] * 3.73, 2.2, 4.1), side, 0.65, 1.2, seed, "blood_glass")] + barred_window(3.73, 2.0, 1.7, 0.7, 0.7, RIGHT, 260, 2) + barred_window(-3.73, 2.0, 1.7, 0.7, 0.7, LEFT, 280, 2)
    parts += shingled(((-3.9, 0.05, 3.35), (3.9, 0.05, 3.3)), ((-4.0, -1.35, 2.72), (4.0, -1.35, 2.68)), 3, "shingle", 300, 0.06, 12, ((1, 9),))
    parts += chimney_stack(-2.4, 3.0, 5.2, 8.6, 330, 0.9) + [part for x, seed in ((-3.3, 340), (0.0, 350), (3.4, 360)) for part in hung((x, -1.25, 2.72), lantern((0, 0, 0), seed, 1.2), 0.15, seed + 8)]
    parts += [beam((3.55, -0.1, 4.6), (3.6, -1.55, 4.7), 0.15, 0.15, "dark_wood", 370, (0, 0, 1), cuts=0, ends=("sawn", "sharp"))] + remains.chain([(3.6, -1.35, 4.6), (3.6, -1.35, 4.25)], 0.10, 371) + [lathe([(0.52, 0.0), (0.33, 0.06), (0.31, 0.34), (0.16, 0.52), (0.0, 0.55)], "iron", 11, (3.6, -1.35, 3.68), seed=374, rough=0.03)]
    parts += [remains.rag(((x, -0.10, 4.95), (x + 0.95, -0.10, 4.95)), 1.35, paint, 380 + index, 5, 6, 0.03, (0.04, -0.1, 0), 0.35, 0.05) for index, (x, paint) in enumerate(((-2.05, "red_stripes"), (1.1, "gold_stripes")))]
    stains = (Stain("soot", (0, -0.1, 2.9), (2.6, 0.5, 0.5)), Stain("soot", (-2.4, 3.0, 8.4), (0.7, 0.7, 0.8)), Stain("blood", (2.4, -0.4, 0.4), (0.5, 0.5, 0.4)))
    return Prop(parts, 1024, crooked((0.010, -0.012), 0.24, (5.0, 7.7), 3.8, 0.07, 81), mud=0.5, moss=0.35, shade_reach=0.9, stains=stains)
