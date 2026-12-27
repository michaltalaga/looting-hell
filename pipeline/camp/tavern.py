"""The Gaping Jaw: a tavern grown round the skull of something that died with its mouth open, and drink is served through it."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, all_moved, larger, lathe, panel, pole, turned
from roofs import ridge_spikes, roof
from sculpted import sculpted
from things import CLAY, bench, candles, ham, hung, keg, lantern, lantern_post, skulls, table, tankard
from timber import beam, boards, shingled
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked, facing, lancet, planked


def jaw(at: tuple[float, float, float], size: float, seed: int, triangles: int = 1100) -> list[Part]:
    """A beast's skull as big as a porch, its mouth open to the ground: its middle is where one walks in."""
    both = (-1, 1)
    forms = [
        ball((0, 0.75, 2.45), (1.20, 1.15, 0.72), CLAY, "bone"),
        limb([(0, 0.2, 2.50), (0, -0.75, 2.30), (0, -1.50, 2.02)], [(0.85, 0.50), (0.62, 0.36), (0.42, 0.24)], CLAY, "bone", melt=0.25),
        *[limb([(side * 0.95, 0.5, 2.75), (side * 1.0, -0.15, 2.72), (side * 0.72, -0.70, 2.50)], [0.24, 0.28, 0.18], CLAY, "bone", melt=0.15) for side in both],
        *[ball((side * 0.62, -0.38, 2.62), (0.30, 0.42, 0.24), CLAY, "hollow", melt=0.06, cut=True) for side in both],
        *[ball((side * 0.17, -1.52, 2.18), (0.10, 0.24, 0.10), CLAY, "hollow", melt=0.04, cut=True) for side in both],
        # Cheekbones, the hinge, and the lower jaw lying along the ground like two kerbs.
        *[limb([(side * 0.95, -0.1, 2.35), (side * 1.38, 0.45, 2.05), (side * 1.25, 0.95, 1.65)], [0.16, 0.15, 0.17], CLAY, "bone", melt=0.12) for side in both],
        *[limb([(side * 1.28, 1.0, 1.75), (side * 1.36, 0.85, 0.9), (side * 1.24, 0.35, 0.28), (side * 1.02, -0.75, 0.16), (side * 0.62, -1.72, 0.14)], [(0.17, 0.30), (0.15, 0.28), 0.20, 0.17, 0.12], CLAY, "bone", melt=0.10) for side in both],
        ball((0, 0.55, 1.25), (0.95, 1.6, 0.98), CLAY, "pit", melt=0.10, cut=True),
        *[limb([(side * 0.85, 0.7, 2.95), (side * 1.55, 0.75, 3.35), (side * 2.15, 0.35, 3.25), (side * 2.45, -0.15, 3.55)], [0.20, 0.17, 0.11, 0.02], CLAY, "horn", melt=0.10) for side in both],
    ]
    made = [sculpted(forms, 0.075, triangles, seed=seed)]
    rng = np.random.default_rng(seed)
    for side in both:
        for index, y in enumerate((-1.62, -1.25, -0.88, -0.52, -0.16)):
            x = side * (0.30 + 0.115 * index)
            long = rng.uniform(0.34, 0.5) * (1.7 if index == 1 else 1.0)
            made.append(lathe([(0.0, -long), (0.05, -long * 0.6), (0.085, 0.0), (0.07, 0.06)], "bone", 5, (x, y + 0.12, 1.90 + 0.10 * index), seed=seed + 10 + index, rough=0.06))
            low = rng.uniform(0.24, 0.36) * (1.5 if index == 0 else 1.0)
            made.append(lathe([(0.075, -0.05), (0.075, 0.0), (0.045, low * 0.6), (0.0, low)], "bone", 5, (side * (0.66 + 0.10 * index), y + 0.02, 0.26), seed=seed + 20 + index, rough=0.06))
    return all_moved([larger(part, size) for part in made], at)


def hall(wide: float, deep: float, stone: float, eave: float, top: float, seed: int, back: float = 0.0, holes: tuple[tuple[int, int], ...] = ((2, 8), (3, 8))) -> list[Part]:
    """A crooked hall of black planks on a stone foot; `wide` and `deep` are half its size."""
    parts = []
    for index, (out, spot, half) in enumerate(((FRONT, (0, back - deep, 0), wide), (BACK, (0, back + deep, 0), wide), (LEFT, (-wide, back, 0), deep), (RIGHT, (wide, back, 0), deep))):
        ends = out in (LEFT, RIGHT)
        parts.append(panel([(-half, -0.05), (half, -0.05), (half, stone), (-half, stone)], 0.24, "masonry", spot, facing(out), seed + index))
        parts += planked(spot, out, 2 * half + 0.2, stone, eave, top - 0.12 if ends else eave, 9 if ends else 12, seed + 5 + index, "dark_wood")
        axes = facing(out)
        parts.append(beam(np.array(spot) + axes @ (-half - 0.15, stone, 0.10), np.array(spot) + axes @ (half + 0.15, stone, 0.10), 0.22, 0.20, "dark_wood", seed + 20 + index, out, cuts=2))
    parts += [beam((x * wide, back + y * deep, 0), (x * (wide + 0.02), back + y * (deep + 0.02), eave + 0.05), 0.24, 0.24, "dark_wood", seed + 30 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    return parts + roof(wide + 0.36, deep + 0.42, eave - 0.18, top, 6, "shingle", seed + 40, holes, 10, back)


def chimney_stack(x: float, y: float, low: float, high: float, seed: int, wide: float = 0.7) -> list[Part]:
    """A chimney whose fire can be seen in its mouth."""
    return [beam((x, y, low), (x + 0.05, y, high), wide, wide * 0.94, "masonry_up", seed, cuts=2, rough=0.05, narrow=0.84), beam((x - wide * 0.4, y, high + 0.02), (x + wide * 0.45, y, high + 0.02), wide * 0.7, 0.05, "coals", seed + 1, (0, 0, 1), 0, 0, 0), *[pole([(x + dx * wide, y + dy * wide, high - 0.1), (x + dx * wide * 1.3, y + dy * wide * 1.3, high + 0.32)], [0.035, 0.004], "iron", 4, seed=seed + 2, ends=(False, False)) for dx in (-0.32, 0.36) for dy in (-0.3, 0.3)]]


def merry(x: float, y: float, seed: int, turn: float = 0.0) -> list[Part]:
    """A table outside with what the last ones left on it."""
    made = table((0, 0), 1.7, seed, 0.7, 0.74) + bench((0, -0.72), 1.6, seed + 20) + bench((0, 0.72), 1.6, seed + 24)
    made += [part for index, (dx, dy) in enumerate(((-0.6, -0.15), (0.12, 0.18), (0.55, -0.12))) for part in tankard((dx, dy, 0.79), seed + 30 + index * 2)] + candles([(-0.2, 0.02, 0.77)], seed + 40)
    return all_moved(made, (x, y, 0), turned((0, 0, turn)))


def gaping_jaw_1() -> Prop:
    """A low hall behind the skull."""
    parts = hall(2.5, 1.5, 0.7, 2.35, 4.1, 10, 1.45) + jaw((0, -0.55, 0), 0.92, 100)
    parts += barred_window(-1.85, -0.17, 1.55, 0.6, 0.6, FRONT, 140, 1) + barred_window(1.9, -0.17, 1.55, 0.6, 0.6, FRONT, 160, 0) + barred_window(2.62, 1.4, 1.5, 0.6, 0.6, RIGHT, 180, 2) + barred_window(-2.62, 1.4, 1.5, 0.6, 0.6, LEFT, 200, 1)
    parts += [beam((-0.7, 0.55, 1.0), (0.7, 0.55, 1.0), 1.8, 0.05, "ember", 220, cuts=0, bend=0, rough=0)]
    parts += keg((2.0, -0.75, 0), 230) + keg((2.45, -0.62, 0), 240) + keg((2.2, -0.85, 0.62), 250, True, 20) + merry(-2.35, -1.55, 260, 12)
    parts += skulls([(-1.1, -2.35, 0.13), (1.2, -2.2, 0.12)], 310) + candles([(0.95, -2.1, 0.02), (-0.95, -2.15, 0.02)], 314)
    parts += chimney_stack(1.5, 2.1, 2.6, 4.9, 320)
    stains = (Stain("soot", (0, 0.2, 2.6), (0.9, 0.8, 0.8)), Stain("blood", (0, -1.6, 0.3), (0.9, 0.7, 0.4)), Stain("soot", (1.5, 2.1, 4.8), (0.6, 0.6, 0.6)))
    return Prop(parts, 1024, crooked((0.015, 0.0), 0.22, (2.3, 4.2), 2.7, 0.06, 51), mud=0.45, moss=0.35, shade_reach=0.7, stains=stains)


def gaping_jaw_2() -> Prop:
    """A floor for sleepers on top, lanterns, a whole row of kegs."""
    parts = hall(2.6, 1.7, 1.2, 4.3, 6.3, 10, 1.65, ((2, 2), (4, 7))) + jaw((0, -0.55, 0), 1.0, 100)
    parts += [beam((-2.95, -0.30, 3.28), (2.95, -0.30, 3.28), 0.62, 0.12, "wood", 130, (0, 0, 1), cuts=2)] + [beam((x, -0.58, 3.30), (x, -0.60, 4.05), 0.09, 0.07, "dark_wood", 131 + index, cuts=0, ends=("sawn", "sharp")) for index, x in enumerate(np.linspace(-2.85, 2.85, 9))] + [beam((-2.95, -0.60, 3.85), (2.95, -0.60, 3.82), 0.10, 0.06, "dark_wood", 141, cuts=2)]
    parts += [part for index, x in enumerate((-1.75, 0.0, 1.75)) for part in lancet((x, -0.20, 3.85), FRONT, 0.55, 0.95, 150 + index * 5, "blood_glass")]
    parts += barred_window(-1.95, -0.17, 1.85, 0.6, 0.6, FRONT, 170, 1) + barred_window(2.0, -0.17, 1.85, 0.6, 0.6, FRONT, 190, 0)
    parts += [part for side, seed in ((LEFT, 210), (RIGHT, 230)) for part in lancet((side[0] * 2.73, 1.6, 3.5), side, 0.6, 1.1, seed, "blood_glass")] + barred_window(2.73, 1.6, 1.75, 0.6, 0.6, RIGHT, 240, 2)
    parts += [beam((-0.75, 0.55, 1.05), (0.75, 0.55, 1.05), 1.9, 0.05, "ember", 260, cuts=0, bend=0, rough=0)]
    parts += [part for index in range(4) for part in keg((1.75 + 0.46 * index, -0.95 - 0.05 * index, 0), 270 + 10 * index)] + [part for index in range(2) for part in keg((2.1 + 0.5 * index, -0.98, 0.64), 312 + 10 * index, True, 8)]
    parts += merry(-2.6, -1.75, 340, 12) + [part for x, seed in ((-1.55, 390), (1.55, 400)) for part in hung((x, -0.62, 3.25), lantern((0, 0, 0), seed, 1.1), 0.22, seed + 8)]
    parts += chimney_stack(1.6, 2.4, 4.6, 7.0, 410) + ridge_spikes((-2.9, 1.65, 6.35), (2.9, 1.65, 6.35), 12, 0.38, 420)
    parts += skulls([(-1.15, -2.5, 0.13), (1.25, -2.4, 0.12), (1.45, -2.2, 0.12)], 440) + [remains.rag(((-0.55, -0.66, 3.80), (0.55, -0.66, 3.80)), 0.62, "red_cloth", 444, 6, 3, 0.05)]
    stains = (Stain("soot", (0, 0.1, 2.9), (1.0, 0.8, 0.8)), Stain("blood", (0, -1.7, 0.3), (1.0, 0.7, 0.4)), Stain("soot", (1.6, 2.4, 6.9), (0.6, 0.6, 0.7)), Stain("soot", (-1.75, -0.2, 4.4), (0.5, 0.3, 0.4)))
    return Prop(parts, 1024, crooked((-0.015, -0.010), 0.24, (4.2, 6.4), 2.8, 0.07, 53), mud=0.5, moss=0.4, shade_reach=0.8, stains=stains)


def gaping_jaw_3() -> Prop:
    """The whole thing: two halls, a turret, the beast's spine along the roof."""
    parts = hall(2.9, 1.8, 1.3, 4.6, 6.9, 10, 1.75, ((2, 2),)) + jaw((0, -0.70, 0), 1.18, 100, 1300)
    # The spine and ribs of the same beast, laid along the ridge and down the slope.
    parts += [lathe([(0.0, -0.17), (0.22, -0.12), (0.19, 0.0), (0.22, 0.12), (0.0, 0.17)], "bone", 7, (x, 1.75, 7.05 - 0.05 * abs(x)), turned((0, 90, 0)), 120 + index, 0.08) for index, x in enumerate(np.linspace(-2.9, 2.9, 11))]
    parts += [pole([(x, 1.75, 7.1), (x + 0.03, 1.60, 7.75 - 0.05 * abs(x))], [0.07, 0.02], "bone", 5, seed=135 + index) for index, x in enumerate(np.linspace(-2.9, 2.9, 11))]
    parts += [pole([(x, 1.75 + side * 0.15, 7.05), (x, 1.75 + side * 1.15, 6.25), (x, 1.75 + side * 2.0, 5.25), (x, 1.75 + side * 2.25, 4.55)], [0.10, 0.10, 0.08, 0.02], "bone", 5, 2, 150 + index * 2 + side) for index, x in enumerate((-2.0, -1.2, 1.2, 2.0)) for side in (-1, 1)]
    parts += [beam((-3.2, -0.32, 3.55), (3.2, -0.32, 3.55), 0.80, 0.13, "wood", 170, (0, 0, 1), cuts=2)] + [beam((x, -0.68, 3.57), (x, -0.70, 4.35), 0.09, 0.07, "dark_wood", 171 + index, cuts=0, ends=("sawn", "sharp")) for index, x in enumerate(np.linspace(-3.1, 3.1, 10))] + [beam((-3.2, -0.70, 4.15), (3.2, -0.70, 4.12), 0.10, 0.06, "dark_wood", 182, cuts=2)]
    parts += [part for index, x in enumerate((-2.0, 0.0, 2.0)) for part in lancet((x, -0.20, 4.1), FRONT, 0.60, 1.05, 190 + index * 5, "blood_glass")] + barred_window(-2.25, -0.17, 1.95, 0.6, 0.6, FRONT, 210, 0) + barred_window(2.3, -0.17, 1.95, 0.6, 0.6, FRONT, 230, 0)
    parts += [part for side, seed in ((LEFT, 250), (RIGHT, 260)) for part in lancet((side[0] * 3.03, 1.75, 3.8), side, 0.65, 1.2, seed, "blood_glass")]
    parts += [beam((-0.85, 0.55, 1.2), (0.85, 0.55, 1.2), 2.1, 0.05, "ember", 270, cuts=0, bend=0, rough=0)]
    # A drinking shed at its side, casks as big as a man behind the bar.
    parts += [beam((x, y, 0), (x, y, 2.6 if y < 0 else 3.1), 0.16, 0.16, "dark_wood", 280 + index, cuts=1) for index, (x, y) in enumerate(((3.45, -1.2), (5.6, -1.2), (5.6, 2.4)))]
    parts += shingled(((3.0, 2.8, 3.55), (5.9, 2.8, 3.45)), ((3.0, -1.6, 2.45), (5.9, -1.6, 2.4)), 6, "shingle", 290, 0.06, 6, ((2, 3),)) + [beam((3.3, -1.2, 2.55), (5.8, -1.2, 2.5), 0.15, 0.13, "dark_wood", 300, cuts=1)]
    parts += [part for index, x in enumerate((3.85, 5.0)) for part in keg((x, 1.2, 0), 310 + index * 10, True, 0, 2.4)] + boards((3.4, -0.35, 1.02), (0, 0.55, 0), (2.1, 0, 0), 3, 0.06, "wood", 335) + boards((3.45, -0.32, 0.05), (2.0, 0, 0), (0, 0, 0.95), 9, 0.04, "dark_wood", 340)
    parts += [part for index, x in enumerate((3.7, 4.3, 4.75, 5.2)) for part in tankard((x, -0.15, 1.05), 352 + index * 2)] + [part for index, x in enumerate((3.7, 4.2, 5.2)) for part in hung((x, -1.15, 2.5), ham(360 + index, 0.9), 0.12, 364 + index)]
    parts += merry(-2.85, -1.65, 370, 12) + [part for x, seed in ((-1.8, 420), (1.8, 430), (4.6, 440)) for part in hung((x, -0.72 if x < 3 else -1.3, 3.5 if x < 3 else 2.5), lantern((0, 0, 0), seed, 1.2), 0.24, seed + 8)]
    parts += chimney_stack(-1.9, 2.6, 5.0, 8.0, 450, 0.85) + skulls([(-1.4, -3.0, 0.14), (1.5, -2.9, 0.13), (1.75, -2.65, 0.12), (-1.65, -2.75, 0.12)], 460, 0.28) + lantern_post((-4.0, -1.0), 2.8, 470, -1)
    parts += [remains.rag(((-0.75, -0.76, 4.12), (0.75, -0.76, 4.12)), 0.8, "red_cloth", 480, 7, 3, 0.05)]
    stains = (Stain("soot", (0, 0.1, 3.4), (1.2, 0.9, 0.9)), Stain("blood", (0, -2.1, 0.3), (1.2, 0.8, 0.5)), Stain("soot", (-1.9, 2.6, 7.8), (0.8, 0.8, 0.8)), Stain("blood", (4.3, -1.1, 0.3), (0.7, 0.4, 0.3)))
    return Prop(parts, 1024, crooked((0.010, -0.012), 0.26, (4.6, 7.0), 3.1, 0.07, 55), mud=0.5, moss=0.4, shade_reach=0.9, stains=stains)
