"""Places of torment. Those that hold a sinner are made empty, with room for a fighter-sized figure (1.75 m) to be put in
later: a cage to stand in, a cauldron to sit in to the chest, a stake to hang on."""
from collections.abc import Sequence

import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, lathe, panel, pole, turned
from sculpted import sculpted
from things import lantern
from timber import band, beam, boards, wheel
from woods import noose

from infernal.bits import CLAY, bones, boulder, coal_bed, logs, mound, put, ring, rubble, screaming, spikes


def bars(places: list[tuple[float, float]], low: float, high: float, thick: float, seed: int, bent: tuple[int, ...] = ()) -> list[Part]:
    """Upright iron bars, some bent outward by whoever was inside."""
    made = []
    for index, (x, y) in enumerate(places):
        middle = (x * 1.10, y * 1.10) if index in bent else (x, y)
        made.append(pole([(x, y, low), (*middle, (low + high) / 2), (x, y, high)], [thick, thick * 0.9, thick], "iron", 4, seed=seed + index, rough=0.06, ends=(False, False)))
    return made


def square(half: float, apart: float) -> list[tuple[float, float]]:
    """Places round a square, this far apart."""
    line = np.linspace(-half, half, round(2 * half / apart) + 1)
    return [(x, side * half) for side in (-1, 1) for x in line] + [(side * half, y) for side in (-1, 1) for y in line[1:-1]]


def hoops(half: float, heights: tuple[float, ...], tall: float, seed: int) -> list[Part]:
    """Flat iron bound round a square cage."""
    made = []
    for index, z in enumerate(heights):
        for side in (-1, 1):
            made += [beam((-half - 0.03, side * half, z), (half + 0.03, side * half, z), tall, 0.030, "iron", seed + index * 4 + side, cuts=0), beam((side * half, -half - 0.03, z), (side * half, half + 0.03, z), tall, 0.030, "iron", seed + 20 + index * 4 + side, (side, 0, 0), cuts=0)]
    return made


def cage() -> Prop:
    """A cage to stand in, 1.4 m square and 2.1 high, with what the last one in it left."""
    parts = boards((-0.79, -0.79, 0.10), (1.58, 0, 0), (0, 1.58, 0), 6, 0.09, "dark_wood", 10, 0.03, 0.04) + [beam((-0.80, y, 0.03), (0.80, y, 0.03), 0.12, 0.09, "dark_wood", 17 + index, (0, 0, 1), cuts=1) for index, y in enumerate((-0.62, 0.62))]
    parts += bars(square(0.73, 0.245), 0.12, 2.32, 0.021, 20, (3, 4)) + hoops(0.735, (0.22, 1.24, 2.28), 0.075, 60)
    parts += [remains.nail((x, -0.765, z), (0, -1, 0), 0.026, 100 + index) for index, (x, z) in enumerate((x, z) for z in (0.22, 1.24, 2.28) for x in (-0.68, 0.0, 0.68))]
    # A roof of iron plates up to the ring it is hauled by.
    corners = [(-0.80, -0.80), (0.80, -0.80), (0.80, 0.80), (-0.80, 0.80)]
    parts += [lathe([(1.13, 2.31), (1.12, 2.38), (0.62, 2.55), (0.12, 2.76), (0.0, 2.77)], "iron", 4, turn=turned((0, 0, 45)), seed=120, smooth_skin=False)]
    parts += [pole([(x, y, 2.39), (x * 0.5, y * 0.5, 2.58), (x * 0.10, y * 0.10, 2.77)], [0.026, 0.024, 0.022], "iron", 4, seed=121 + index) for index, (x, y) in enumerate(corners)] + spikes([((x * 0.98, y * 0.98, 2.36), (x * 1.04, y * 1.04, 2.62)) for x, y in corners], 0.030, 126)
    parts += [ring((0, 0, 2.89), 0.135, 0.030, (90, 0, 20), seed=130), *remains.chain([(0.02, 0.02, 2.80), (0.42, -0.30, 2.60), (0.64, -0.80, 2.42), (0.66, -0.83, 1.96)], 0.11, 131)]
    # The door: a frame of its own on hinges, with a lock no key was made for.
    parts += [beam((x, -0.785, 0.20), (x, -0.785, 2.24), 0.07, 0.030, "iron", 140 + index, cuts=0) for index, x in enumerate((-0.30, 0.40))] + [slab_of_iron((0.46, -0.815, 1.22), (0.11, 0.05, 0.14), 143)]
    parts += [panel([(-0.028, -0.055), (0.028, -0.055), (0.014, 0.0), (0.03, 0.045), (-0.03, 0.045), (-0.014, 0.0)], 0.012, "pit", (0.46, -0.868, 1.21), seed=144)]
    parts += [remains.skull((-0.46, 0.34, 0.26), 0.25, (-14, 10, -36), True, 240, seed=150), *bones([((-0.20, 0.46, 0.17), (0.18, 0.30, 0.17)), ((0.22, 0.52, 0.17), (0.34, 0.16, 0.18))], 0.020, 151), *remains.shackle((0.40, 0.30, 0.18), 0.065, 0.016, (0, 0, 40), 153), *remains.chain([(0.46, 0.35, 0.17), (0.66, 0.64, 0.17), (0.70, 0.68, 0.60)], 0.085, 154)]
    parts += remains.claw((-0.245, -0.80, 1.30), 0.19, (-70, 0, 6), 1.0, 160, "bone", 1.1)
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.4, stains=(Stain("blood", (-0.1, 0.1, 0.16), (0.5, 0.5, 0.05)), Stain("blood", (-0.25, -0.76, 1.15), (0.14, 0.1, 0.3))))


def slab_of_iron(at: tuple[float, float, float], half: tuple[float, float, float], seed: int) -> Part:
    """A lock's box, its edges beaten round."""
    return sculpted([slab((0, 0, 0), half, CLAY, "iron", rounding=0.025), *[ball((x * half[0] * 0.72, -half[1], z * half[2] * 0.75), 0.016, CLAY, "iron", melt=0.006) for x in (-1, 1) for z in (-1, 1)]], 0.018, 130, at, seed=seed)


def hanging_cage() -> Prop:
    """A gibbet: a man-high cage of iron hung from a post, its floor at the height of a man's chest."""
    parts = [*gibbet(), *in_the_air(24)]
    parts += [remains.skull((0.76, -0.20, 2.42), 0.26, (-6, 0, -8), True, 260, seed=50), remains.nail((0.76, -0.115, 2.60), (0, -1, 0), 0.03, 51), *remains.parchment((0.76, -0.125, 2.05), (0, -1, 0), 0.19, 0.32, 52)]
    # Two crows' worth of rags, and what fell through its floor.
    parts += [remains.rag(((-0.80, -0.32, 1.12), (-0.40, -0.40, 1.12)), 0.46, "cloth", 54, 5, 4, 0.02), remains.skull((-0.52, -0.16, 0.11), 0.23, (-24, 20, 30), False, 200, seed=55), *bones([((-0.86, 0.04, 0.03), (-0.60, 0.26, 0.03)), ((-0.36, 0.14, 0.03), (-0.10, 0.02, 0.03))], 0.020, 56), *spikes([((0.94, 0, 4.20), (1.02, 0, 4.36)), ((0.55, 0, 4.24), (0.53, 0, 4.38))], 0.02, 58)]
    return Prop(parts, 1024, mud=0.45, moss=0.35, shade_reach=0.4, stains=(Stain("blood", (-0.55, 0, 1.08), (0.45, 0.45, 0.10)), Stain("blood", (-0.55, -0.1, 0.0), (0.45, 0.4, 0.06)), Stain("blood", (0.76, -0.12, 2.25), (0.09, 0.06, 0.22))))


def gibbet() -> list[Part]:
    """The post, and the chain that the cage hangs on from its arm."""
    parts = [beam((0.10, 0.02, 0.09), (1.38, -0.02, 0.11), 0.22, 0.20, "dark_wood", 10, (0, 0, 1), cuts=2, rough=0.10), beam((0.76, -0.64, 0.10), (0.74, 0.64, 0.10), 0.22, 0.18, "dark_wood", 11, (0, 0, 1), cuts=2, rough=0.10)]
    parts += [beam((0.75, 0, 0.12), (0.77, 0.01, 4.30), 0.24, 0.23, "wood", 12, bend=0.012, rough=0.10, cuts=4, ends=("sawn", "broken")), beam((1.00, 0, 4.12), (-0.94, 0, 4.20), 0.20, 0.19, "wood", 13, cuts=3, rough=0.10), beam((0.70, 0, 3.32), (-0.02, 0, 4.12), 0.14, 0.13, "dark_wood", 14, cuts=1, rough=0.10)]
    parts += [beam((0.75 + side * 0.52, 0, 0.16), (0.75 + side * 0.06, 0, 0.82), 0.11, 0.10, "dark_wood", 15 + side, cuts=0, rough=0.10) for side in (-1, 1)] + [remains.lashing((0.76, 0, 4.12), (0, 0, 1), 0.17, 0.20, 17), remains.lashing((-0.55, 0, 4.18), (1, 0, 0), 0.135, 0.14, 18)]
    return [*parts, *remains.chain([(-0.55, 0, 4.10), (-0.55, 0, 3.52)], 0.13, 20), ring((-0.55, 0, 3.50), 0.07, 0.018, (90, 0, 0), seed=21)]


BARS = np.linspace(0, 2 * np.pi, 10, endpoint=False) + 0.3
"""How far round the hanging cage each of its bars stands."""


def in_the_air(seed: int, left_out: Sequence[int] = ()) -> list[Part]:
    """The cage itself: a floor and a crown of iron with bars bellied out between them, big enough to stand in. Where the bars of a door are `left_out`, the bands stop on either side of it."""
    x = -0.55
    made = [lathe([(0.0, 1.05), (0.40, 1.05), (0.42, 1.12), (0.0, 1.13)], "iron", 10, (x, 0, 0), seed=seed), lathe([(0.45, 3.04), (0.43, 3.12), (0.24, 3.34), (0.07, 3.46), (0.0, 3.47)], "iron", 10, (x, 0, 0), seed=seed + 1, smooth_skin=False)]
    made += [upright((x, 0), turn, seed + 2 + index) for index, turn in enumerate(BARS) if index not in left_out]
    bands = [(seed + 14 + index, high) for index, high in enumerate((1.62, 2.50))]
    made += [hoop((x, 0, high), (BARS[max(left_out) + 1], BARS[min(left_out) - 1] + 2 * np.pi), of) for of, high in bands] if left_out else [band(0.468, (x, 0, high), 0.06, 0.012, sides=10, seed=of) for of, high in bands]
    return made + spikes([((x + 0.40 * np.cos(turn), 0.40 * np.sin(turn), 1.08), (x + 0.52 * np.cos(turn), 0.52 * np.sin(turn), 0.92)) for turn in np.linspace(0, 2 * np.pi, 5, endpoint=False)], 0.022, seed + 18)


def upright(middle: tuple[float, float], turn: float, seed: int) -> Part:
    """A bar of the hanging cage, so far round its middle."""
    (x, y), way = middle, np.array((np.cos(turn), np.sin(turn)))
    return pole([(x + out * way[0], y + out * way[1], high) for out, high in ((0.40, 1.10), (0.46, 1.75), (0.45, 2.50), (0.43, 3.08))], [0.019] * 4, "iron", 4, seed=seed, rough=0.05, ends=(False, False))


def hoop(middle: tuple[float, float, float], turns: tuple[float, float], seed: int) -> Part:
    """What there is of a band round the hanging cage from here round to there."""
    x, y, z = middle
    line = [(x + 0.474 * np.cos(turn), y + 0.474 * np.sin(turn), z) for turn in np.linspace(*turns, max(3, round((turns[1] - turns[0]) / 0.6) + 1))]
    return pole(line, [0.022] * len(line), "iron", 4, seed=seed, rough=0.05)


POT = [(0.0, 0.42), (0.40, 0.42), (0.72, 0.55), (0.94, 0.82), (1.02, 1.14), (0.97, 1.42), (0.94, 1.50), (1.05, 1.60), (1.04, 1.66), (0.95, 1.65), (0.87, 1.56), (0.87, 1.36), (0.0, 1.36)]


def cauldron() -> Prop:
    """A cauldron big enough to boil a sinner in, on three stones over a fire. The stew stands at a sitting man's chest."""
    parts = [lathe(POT, "iron", 24, seed=10, rough=0.012), lathe([(0.90, 1.375), (0.5, 1.385), (0.0, 1.38)], "gore", 18, seed=11, rough=0.01)]
    parts += [band(1.025, (0, 0, 1.13), 0.10, 0.018, sides=24, seed=12)] + [remains.nail((1.045 * np.cos(turn), 1.045 * np.sin(turn), 1.13), (np.cos(turn), np.sin(turn), 0), 0.034, 13 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 18, endpoint=False))]
    parts += [boulder((0.70 * np.cos(turn), 0.70 * np.sin(turn), 0.24), (0.29, 0.27, 0.34), "rock", 32 + index, 130) for index, turn in enumerate(np.radians((30, 150, 270)))]
    parts += [coal_bed((0, 0, 0), 0.66, 0.20, 36), *logs((0, 0, 0), 0.88, 0.10, 8, 0.075, 37, 0.12)]
    # A devil cast in its belly looks out at whoever feeds the fire, with a ring through his nose.
    parts += [screaming((0.0, -0.95, 1.06), 0.76, (6, 0, 0), "iron", 50, 520, 0.36), ring((0.0, -1.125, 0.98), 0.080, 0.018, (84, 0, 0), seed=51, sides=9, around=4)]
    for side in (-1, 1):
        parts += [sculpted([limb([(0, 0, -0.10), (side * 0.10, 0, 0.0), (side * 0.13, 0, 0.09)], [0.075, 0.075, 0.045], CLAY, "iron")], 0.030, 70, (side * 0.96, 0, 1.44), seed=52 + side), ring((side * 1.13, 0, 1.40), 0.17, 0.032, (90, 0, side * 16), seed=55 + side)]
    # What is in it would like to get out.
    parts += remains.claw((-0.48, -0.90, 1.62), 0.25, (-38, 0, -28), 0.7, 60, "dead_skin", 1.15) + remains.claw((0.74, 0.52, 1.60), 0.24, (30, 0, 126), 0.7, 61, "bone", 0.9) + [remains.skull((0.34, 0.24, 1.46), 0.26, (-30, 14, 24), False, 220, "old_bone", 62), *bones([((-0.42, 0.34, 1.40), (-0.16, 0.52, 1.52))], 0.024, 63)]
    parts += [pole([(-0.10, 0.10, 1.38), (-0.50, 0.66, 1.72), (-0.62, 0.84, 1.86)], [0.030, 0.026, 0.028], "pale_wood", 6, seed=64)]
    parts += [remains.skull((0.60, -0.92, 0.12), 0.24, (-16, 8, 26), True, 220, seed=65), *bones([((-0.86, -0.80, 0.04), (-0.52, -0.94, 0.04)), ((0.86, -0.66, 0.04), (1.08, -0.34, 0.05))], 0.022, 66)]
    stains = (Stain("soot", (0, 0, 0.55), (1.15, 1.15, 0.45)), Stain("soot", (0, 0, 0.0), (1.1, 1.1, 0.12)), Stain("blood", (-0.46, -0.94, 1.45), (0.16, 0.16, 0.34)), Stain("blood", (0.42, -0.90, 1.55), (0.24, 0.2, 0.18)), Stain("blood", (0.78, 0.55, 1.45), (0.2, 0.2, 0.34)))
    return Prop(parts, 1024, mud=0.15, moss=0, shade_reach=0.5, stains=stains)


def stake() -> Prop:
    """One thick sharpened stake for a sinner to hang on, braced at its foot, its upper part black with blood."""
    parts = [pole([(0, 0, 0), (0.015, 0, 0.9), (-0.01, 0.01, 1.85), (0.0, 0.0, 2.35), (0.0, 0.0, 2.75)], [0.150, 0.130, 0.112, 0.080, 0.006], "bark", 9, 2, 10, 0.08)]
    for index, turn in enumerate(np.radians((20, 140, 260))):
        way = np.array((np.cos(turn), np.sin(turn)))
        parts += [pole([(*(way * 0.44), 0.0), (*(way * 0.11), 0.66)], [0.058, 0.050], "dark_wood", 6, seed=12 + index, rough=0.12)]
    parts += [remains.lashing((0, 0, 0.62), (0, 0, 1), 0.19, 0.17, 18, 8), mound((0, 0, 0), 0.44, 0.13, "soil", 19)] + rubble([(0.30, -0.24, 0.07, 0.11), (-0.32, 0.10, 0.07, 0.12), (-0.05, 0.36, 0.06, 0.10), (-0.18, -0.36, 0.05, 0.08)], 20)
    parts += [remains.skull((0.10, -0.32, 0.16), 0.23, (-12, 6, 20), True, 230, seed=30), *remains.shackle((0, 0, 1.52), 0.150, 0.018, (0, 8, 0), 31), *remains.chain([(0.17, 0, 1.48), (0.20, -0.02, 1.02)], 0.085, 32), remains.rag(((-0.12, -0.05, 1.78), (0.06, -0.12, 1.80)), 0.42, "cloth", 33, 4, 4, 0.02)]
    return Prop(parts, 512, mud=0.4, moss=0.15, shade_reach=0.3, stains=(Stain("blood", (0, 0, 2.35), (0.25, 0.25, 0.65)), Stain("blood", (0, -0.1, 1.6), (0.16, 0.16, 0.5)), Stain("blood", (0, 0, 0.1), (0.4, 0.4, 0.12))))


def stake_row() -> Prop:
    """A hedge of sharpened stakes leaning at whoever comes, as the Landsknechts plant against horse; somebody came."""
    parts = [pole([(-1.45, 0.25, 0.32), (0, 0.24, 0.30), (1.45, 0.25, 0.33)], [0.115, 0.125, 0.105], "bark", 8, 2, 10, 0.08)]
    rng = np.random.default_rng(12)
    for index in range(8):
        x = -1.27 + index * 0.365
        lean, high = rng.uniform(-0.07, 0.07), rng.uniform(-0.10, 0.08)
        parts += [pole([(x, 0.56, 0.0), (x + lean * 0.5, 0.10, 0.52), (x + lean, -0.42, 1.10 + high), (x + lean * 1.2, -0.62, 1.34 + high)], [0.068, 0.064, 0.055, 0.004], "dark_wood" if index % 3 else "bark", 6, seed=20 + index, rough=0.10)] + ([remains.lashing((x + lean * 0.3, 0.24, 0.40), (0, -0.7, 0.72), 0.135, 0.10, 30 + index)] if index % 2 == 0 else [])
    parts += [pole([(side * 1.10, 0.36, 0.0), (side * 1.16, 0.22, 0.62)], [0.055, 0.045], "dark_wood", 6, seed=40 + side, rough=0.1) for side in (-1, 1)]
    parts += [remains.skull((-0.53, -0.56, 1.30), 0.27, (-14, 8, 8), True, 260, seed=50), remains.rag(((0.42, -0.42, 1.10), (0.86, -0.38, 1.06)), 0.62, "red_cloth", 51, 6, 5, 0.12, (0.05, -0.04, 0)), *remains.ribs((0.20, -0.36, 0.20), 0.40, (-64, 0, 30), 5, 52), *bones([((-0.92, -0.34, 0.03), (-0.62, -0.50, 0.03)), ((0.62, -0.30, 0.03), (0.98, -0.42, 0.04))], 0.021, 53), remains.skull((-0.10, -0.52, 0.12), 0.24, (-20, -12, -16), False, 200, seed=55)]
    parts += [mound((x, 0.52, 0), 0.20, 0.10, "soil", 60 + index, 1.8) for index, x in enumerate((-1.0, -0.25, 0.5, 1.1))]
    return Prop(parts, 512, mud=0.4, moss=0.25, shade_reach=0.35, stains=(Stain("blood", (-0.53, -0.5, 1.15), (0.14, 0.2, 0.25)), Stain("blood", (0.55, -0.45, 1.12), (0.3, 0.25, 0.25)), Stain("blood", (0.2, -0.38, 0.05), (0.5, 0.3, 0.05))))


def breaking_wheel() -> Prop:
    """The wheel sinners are broken on, held up on a pole, chains hanging from its rim and rags left in its spokes."""
    turn = turned((24, 0, 0))
    middle = np.array((0, 0, 2.55), np.float32)

    def on(reach: float, degrees: float, up: float = 0.0) -> tuple[float, float, float]:
        """A place on the wheel, so far from its hub."""
        a = np.radians(degrees)
        x, y, z = (float(each) for each in middle + turn @ np.array((reach * np.cos(a), reach * np.sin(a), up), np.float32))
        return x, y, z

    parts = [pole([(0, 0, 0), (0.02, 0.01, 1.2), (0, 0, 2.48)], [0.140, 0.120, 0.105], "wood", 8, 2, 10, 0.10)]
    parts += wheel((0, 0, 2.55), 0.96, tuple(turn[:, 2]), 8, 0.12, 12, broken=(5,))
    parts += [mound((0, 0, 0), 0.40, 0.12, "soil", 30), *rubble([(0.26, -0.16, 0.08, 0.12), (-0.26, -0.12, 0.08, 0.12), (0.02, 0.28, 0.08, 0.13)], 31)]
    for index, degrees in enumerate((205, 290, 338, 60)):
        x, y, z = on(0.92, degrees)
        parts += remains.chain([(x, y, z), (x, y, z - (0.62, 0.40, 0.70, 0.45)[index])], 0.095, 40 + index * 3)
        if index % 2 == 0:
            parts += remains.shackle((x - 0.075, y, z - (0.62, 0.40, 0.70, 0.45)[index] - 0.05), 0.062, 0.015, (0, 0, 0), 41 + index * 3)
    parts += remains.claw(on(0.88, 250, 0.10), 0.20, (-64, 10, -10), 1.1, 56, "bone", 0.9) + remains.claw(on(0.85, 120, 0.10), 0.20, (60, 0, 40), 1.1, 57, "bone", 0.9)
    parts += [remains.rag((on(0.80, 262, -0.02), on(0.86, 292, -0.02)), 0.78, "cloth", 58, 6, 5, 0.08), remains.lashing(on(0.72, 200), tuple(turn @ np.array((np.cos(3.49), np.sin(3.49), 0))), 0.075, 0.14, 59)]
    parts += spikes([(on(0.99, degrees, 0.03), on(1.00, degrees, 0.22)) for degrees in range(12, 372, 45)], 0.022, 70)
    parts += [remains.skull((0.30, -0.36, 0.12), 0.24, (-14, 10, 24), True, 220, seed=80), *bones([((-0.36, -0.34, 0.03), (-0.10, -0.50, 0.03)), ((-0.42, 0.10, 0.04), (-0.56, 0.40, 0.03))], 0.021, 81), *remains.parchment((0, -0.125, 1.62), (0, -1, 0), 0.19, 0.32, 83)]
    return Prop(parts, 1024, mud=0.4, moss=0.2, shade_reach=0.35, stains=(Stain("blood", (0, 0, 2.55), (0.75, 0.75, 0.30)), Stain("blood", (0.02, -0.08, 2.1), (0.14, 0.14, 0.5)), Stain("blood", (0, 0, 0.05), (0.5, 0.5, 0.08))))


def gallows() -> Prop:
    """A gallows for two on a platform with steps, the nooses empty; those who waited stood on the trap."""
    parts = boards((-1.45, -0.72, 0.94), (2.90, 0, 0), (0, 1.66, 0), 12, 0.09, "wood", 10, 0.04, 0.05, lost=(2,), broken=(8,))
    parts += [beam((x, y, 0), (x * 0.99, y, 0.90), 0.17, 0.17, "dark_wood", 26 + index, cuts=1, rough=0.10) for index, (x, y) in enumerate((x, y) for x in (-1.32, 0.0, 1.32) for y in (-0.58, 0.80))]
    parts += [beam((-1.44, y, 0.83), (1.44, y, 0.83), 0.14, 0.09, "dark_wood", 34 + index, cuts=2) for index, y in enumerate((-0.62, 0.84))] + [beam((-1.30, -0.62, 0.12 if side > 0 else 0.76), (-0.04, -0.62, 0.76 if side > 0 else 0.12), 0.10, 0.05, "dark_wood", 37 + side, cuts=0) for side in (-1, 1)]
    parts += [beam((x, 0.50, 0.92), (x * 0.995, 0.50, 3.72), 0.20, 0.20, "wood", 40 + index, cuts=3, rough=0.10) for index, x in enumerate((-1.24, 1.24))] + [beam((-1.46, 0.50, 3.68), (1.46, 0.50, 3.70), 0.20, 0.20, "wood", 42, cuts=3, rough=0.10)]
    parts += [beam((side * 1.20, 0.50, 3.02), (side * 0.66, 0.50, 3.60), 0.12, 0.11, "dark_wood", 44 + side, cuts=0, rough=0.10) for side in (-1, 1)]
    for index, x in enumerate((-0.48, 0.52)):
        parts += noose((x, 0.50, 3.60), 0.92, 50 + index * 4) + [remains.lashing((x, 0.50, 3.69), (1, 0, 0), 0.145, 0.09, 58 + index)]
    parts += [part for index in range(3) for part in boards((0.20, -0.98 - index * 0.28, 0.72 - index * 0.24), (0.80, 0, 0), (0, 0.30, 0), 1, 0.07, "wood", 62 + index)] + [beam((x, -0.62, 0.86), (x, -1.58, 0.02), 0.16, 0.07, "dark_wood", 66 + index, (1, 0, 0), cuts=1) for index, x in enumerate((0.20, 1.00))]
    # A lantern for hangings at night, the hangman's bench-mark of skulls, and who still hangs about below.
    parts += [beam((-1.24, 0.42, 2.34), (-1.24, 0.02, 2.40), 0.07, 0.07, "dark_wood", 70, (1, 0, 0), cuts=0), *lantern((-1.24, 0.06, 2.37), 71, 0.85)]
    parts += [remains.skull((x, 0.50, 3.90), 0.24, (-4, 0, turn), jaw, 220, seed=76 + index) for index, (x, turn, jaw) in enumerate(((-1.22, 12, True), (1.20, -16, False)))] + [remains.skull((-0.92, -0.70, 0.12), 0.24, (-18, 12, -20), True, 220, seed=79), *remains.ribs((-0.62, -0.78, 0.14), 0.36, (-80, 0, 60), 4, 80), *remains.parchment((1.24, 0.385, 2.10), (0, -1, 0), 0.22, 0.36, 82)]
    parts += [remains.rope([(0.62, -0.30, 0.955), (0.80, -0.14, 0.955), (0.66, 0.04, 0.955), (0.46, -0.10, 0.955), (0.60, -0.28, 0.965)], 0.018, 2, 84)]
    return Prop(parts, 1024, mud=0.45, moss=0.3, shade_reach=0.5, stains=(Stain("blood", (-0.48, 0.45, 0.95), (0.3, 0.3, 0.05)), Stain("blood", (-0.6, -0.75, 0.03), (0.5, 0.4, 0.06)), Stain("soot", (-1.24, 0.06, 2.35), (0.12, 0.12, 0.12))))


def rack() -> Prop:
    """The rack: a long frame with a roller at each end, its ropes slack, still wet from the last one."""
    parts = [beam((-1.36, side * 0.45, 0.74), (1.36, side * 0.45, 0.74), 0.19, 0.15, "wood", 10 + side, cuts=3, rough=0.08) for side in (-1, 1)] + [beam((x * 1.06, y, 0), (x, y, 0.86), 0.16, 0.16, "dark_wood", 13 + index, cuts=1, rough=0.08) for index, (x, y) in enumerate((x, y) for x in (-1.08, 1.08) for y in (-0.47, 0.47))]
    parts += [beam((x, -0.50, 0.82), (x, 0.50, 0.82), 0.17, 0.05, "wood", 18 + index, (0, 0, 1), cuts=1) for index, x in enumerate((-0.70, -0.42, -0.12, 0.17, 0.46, 0.74))] + [beam((-1.10, 0, 0.26), (1.10, 0, 0.26), 0.13, 0.09, "dark_wood", 25, cuts=1)] + [beam((x, -0.46, 0.27), (x, 0.46, 0.27), 0.11, 0.09, "dark_wood", 26 + index, (1, 0, 0), cuts=0) for index, x in enumerate((-1.10, 1.10))]
    for side in (-1, 1):
        x = side * 1.17
        parts += [pole([(x, -0.60, 0.92), (x, 0, 0.92), (x, 0.60, 0.92)], [0.085, 0.080, 0.085], "dark_wood", 8, seed=30 + side, rough=0.05), band(0.095, (x, -0.545, 0.92), 0.05, 0.010, turned((90, 0, 0)), 8, 32 + side), band(0.095, (x, 0.545, 0.92), 0.05, 0.010, turned((90, 0, 0)), 8, 35 + side)]
        parts += [pole([(x - 0.34 * np.cos(a), -0.605, 0.92 - 0.27 * np.sin(a)), (x + 0.34 * np.cos(a), -0.605, 0.92 + 0.27 * np.sin(a))], [0.026, 0.026], "wood", 5, seed=38 + index + side) for index, a in enumerate((0.45, 2.02))]
        parts += [remains.lashing((x, y, 0.92), (0, 1, 0), 0.105, 0.13, 42 + side + int(10 * y), 8) for y in (-0.22, 0.22)]
        parts += [part for y in (-0.22, 0.22) for part in [remains.rope([(x - side * 0.02, y, 1.02), (x - side * 0.28, y, 0.93), (x - side * 0.52, y * 1.1, 0.87)], 0.016, 3, 46), *remains.shackle((x - side * 0.60, y * 1.1, 0.87), 0.060, 0.015, (0, 0, 180 if side > 0 else 0), 47)]]
    parts += spikes([((-0.12, y, 0.84), (-0.12, y, 0.93)) for y in (-0.34, -0.17, 0.0, 0.17, 0.34)], 0.016, 60)
    parts += [remains.skull((-0.52, -0.30, 0.12), 0.23, (-18, 10, -28), True, 220, seed=66), lathe([(0.15, 0.0), (0.20, 0.20), (0.18, 0.20), (0.16, 0.13), (0, 0.13)], "dark_wood", 9, (0.32, -0.06, 0.0), seed=67), lathe([(0.17, 0.15), (0, 0.16)], "gore", 9, (0.32, -0.06, 0.0), seed=68), *remains.candle((1.08, 0.47, 0.86), 0.18, 0.034, 69), *remains.candle((-1.06, 0.49, 0.86), 0.12, 0.034, 70)]
    stains = (Stain("blood", (0.1, 0, 0.86), (0.6, 0.4, 0.06)), Stain("blood", (0.35, -0.05, 0.3), (0.3, 0.25, 0.3)), Stain("blood", (-0.6, 0.2, 0.86), (0.25, 0.2, 0.05)))
    return Prop(parts, 512, mud=0.3, moss=0.1, shade_reach=0.35, stains=stains)


def execution_block() -> Prop:
    """A headsman's block with the axe left in it, and a basket that isn't empty."""
    parts = [lathe([(0.42, 0.0), (0.37, 0.10), (0.345, 0.32), (0.37, 0.60)], "bark", 12, seed=10, rough=0.06), lathe([(0.372, 0.59), (0.36, 0.635), (0.0, 0.645)], "pale_wood", 12, seed=11, rough=0.03)]
    # A place for the chin has been cut in it, and every blow that went through left its line.
    parts += [panel([(-0.13, 0), (0.13, 0), (0.09, 0.05), (-0.09, 0.05)], 0.05, "pit", (0, -0.335, 0.60), turned((-90, 0, 0)), 12)] + [beam((x, -0.16, 0.648), (x + lean, 0.14, 0.648), 0.016, 0.006, "pit", 13 + index, (0, 0, 1), 0, 0, 0) for index, (x, lean) in enumerate(((-0.16, 0.05), (-0.07, -0.03), (0.17, 0.03)))]
    blade = [(-0.03, -0.09), (0.05, -0.10), (0.20, -0.20), (0.27, -0.05), (0.26, 0.12), (0.18, 0.22), (0.05, 0.10), (-0.03, 0.09)]
    axes = np.stack([np.array((-0.38, -0.28, -0.88)), np.array((0.55, 0.62, -0.44)) * -1, np.zeros(3)], -1).astype(np.float32)
    axes[:, 0] /= np.linalg.norm(axes[:, 0])
    axes[:, 1] -= axes[:, 0] * (axes[:, 0] @ axes[:, 1])
    axes[:, 1] /= np.linalg.norm(axes[:, 1])
    axes[:, 2] = np.cross(axes[:, 0], axes[:, 1])
    parts += [panel(blade, 0.030, "iron", (0.10, 0.12, 0.83), axes, 20), pole([(0.06, 0.05, 0.84), (0.38, 0.24, 1.08), (0.74, 0.43, 1.34)], [0.026, 0.024, 0.028], "wood", 6, 2, 21, 0.05), remains.lashing((0.62, 0.37, 1.255), (0.70, 0.38, 0.52), 0.036, 0.18, 22)]
    basket = [(0.19, 0.0), (0.235, 0.12), (0.275, 0.28), (0.29, 0.32), (0.25, 0.32), (0.22, 0.20), (0.0, 0.19)]
    parts += [lathe(basket, "thatch", 14, (-0.04, -0.72, 0), seed=30, rough=0.05), ring((-0.04, -0.72, 0.315), 0.272, 0.024, paint="rope", seed=31), ring((-0.04, -0.72, 0.13), 0.240, 0.018, paint="rope", seed=32)]
    parts += [remains.skull((-0.10, -0.70, 0.36), 0.25, (-24, 10, 24), True, 260, seed=33), remains.skull((0.08, -0.80, 0.30), 0.22, (-40, -20, -30), False, 180, "old_bone", 34)]
    parts += [remains.rag(((-0.36, 0.06, 0.62), (-0.24, -0.27, 0.62)), 0.50, "red_cloth", 36, 5, 4, 0.02, (-0.06, -0.03, 0), out=(-0.8, -0.5, 0)), *remains.candle((-0.22, 0.20, 0.64), 0.13, 0.034, 37), *bones([((0.26, -0.52, 0.03), (0.50, -0.30, 0.03))], 0.020, 39)]
    return Prop(parts, 512, mud=0.35, moss=0.2, shade_reach=0.3, stains=(Stain("blood", (0, -0.06, 0.65), (0.32, 0.30, 0.07)), Stain("blood", (0.0, -0.38, 0.45), (0.18, 0.12, 0.35)), Stain("blood", (0.09, 0.10, 0.72), (0.18, 0.18, 0.14)), Stain("blood", (0, -0.55, 0.02), (0.4, 0.4, 0.05))))


def iron_maiden() -> Prop:
    """An iron maiden standing open, spikes inside its doors, a woman's calm face on it that has seen them all."""
    parts = [lathe([(0.60, 0.0), (0.58, 0.10), (0.52, 0.14), (0, 0.14)], "iron", 8, (0, 0.03, 0), turned((0, 0, 22.5)), seed=10, smooth_skin=False)]
    parts += [shell_half(side) for side in (-1, 1)] + [panel([(-0.40, 0.0), (0.40, 0.0), (0.44, 1.30), (0.30, 1.72), (-0.30, 1.72), (-0.44, 1.30)], 0.05, "pit", (0, 0.33, 0.14), seed=14)]
    parts += [sculpted(maiden_head(), 0.030, 620, seed=20)]
    for side in (-1, 1):
        hinge = np.array((side * 0.46, -0.10, 0.14))
        out = np.array((np.sin(np.radians(38)) * side, -np.cos(np.radians(38)), 0))
        parts += [door_leaf(hinge, out, side)]
        inner = np.array((-out[1] * side, out[0] * side, 0)) * -1
        parts += spikes([(tuple(hinge + out * far + (0, 0, high)), tuple(hinge + out * far + inner * 0.20 + (0, 0, high))) for far, high in ((0.16, 0.32), (0.42, 0.44), (0.18, 0.72), (0.42, 0.86), (0.18, 1.12), (0.40, 1.24), (0.24, 1.46))], 0.026, 30 + side * 8)
        parts += [pole([tuple(hinge + (0, 0, high - 0.06)), tuple(hinge + (0, 0, high + 0.06))], [0.040, 0.040], "iron", 6, seed=50 + side + int(high * 10)) for high in (0.28, 0.85, 1.42)]
    parts += spikes([((x, 0.30, high), (x, 0.13, high)) for x, high in ((-0.18, 0.62), (0.18, 0.72), (0.0, 0.98), (-0.20, 1.24), (0.20, 1.32), (0.0, 1.52))], 0.024, 60)
    parts += [*remains.shackle((-0.12, -0.52, 0.03), 0.060, 0.015, (0, 0, 60), 70), *remains.chain([(-0.06, -0.48, 0.03), (0.16, -0.62, 0.03), (0.42, -0.52, 0.04)], 0.09, 71), remains.skull((0.06, 0.12, 0.27), 0.24, (-18, 0, 16), True, 220, seed=74), *remains.candle((-0.44, 0.34, 0.14), 0.15, 0.034, 75)]
    stains = (Stain("blood", (0, 0.1, 0.16), (0.45, 0.5, 0.06)), Stain("blood", (0, 0.25, 0.9), (0.3, 0.15, 0.6)), Stain("blood", (0.0, -0.36, 0.05), (0.4, 0.35, 0.1)), Stain("blood", (-0.09, -0.32, 2.12), (0.05, 0.08, 0.16)), Stain("blood", (0.09, -0.32, 2.12), (0.05, 0.08, 0.16)))
    return Prop(parts, 512, mud=0.25, moss=0.05, shade_reach=0.35, stains=stains)


def shell_half(side: int) -> Part:
    """One side of its body, from its foot to its shoulder, open to the front."""
    outline = [(-0.46, 0.0), (0.14, 0.0), (0.16, 1.05), (0.13, 1.48), (-0.02, 1.76), (-0.44, 1.76)]
    return panel(outline if side > 0 else [(-x, y) for x, y in reversed(outline)], 0.06, "iron", (side * 0.46, -0.05, 0.13), np.stack([np.array((0, -side, 0)), np.array((0, 0, 1)), np.array((-side, 0, 0))], -1).astype(np.float32), 12 + side)


def door_leaf(hinge: np.ndarray, out: np.ndarray, side: int) -> Part:
    """One of its doors, standing open."""
    outline = [(0.0, 0.0), (0.50, 0.0), (0.54, 0.95), (0.48, 1.40), (0.30, 1.66), (0.0, 1.66)]
    face = np.cross(out, (0, 0, 1))
    if side < 0:
        return panel([(-x, y) for x, y in reversed(outline)], 0.055, "iron", tuple(hinge), np.stack([-out, np.array((0, 0, 1)), -face], -1).astype(np.float32), 26, 0.01)
    return panel(outline, 0.055, "iron", tuple(hinge), np.stack([out, np.array((0, 0, 1)), face], -1).astype(np.float32), 27, 0.01)


def maiden_head() -> list:
    """Shoulders, a wimple and a face with shut eyes, cast in one."""
    return [
        ball((0, 0.06, 1.86), (0.50, 0.36, 0.16), CLAY, "iron"),
        limb([(0, 0.05, 1.88), (0, 0.02, 2.06)], [0.24, 0.20], CLAY, "iron", melt=0.10),
        ball((0, 0.02, 2.26), (0.25, 0.27, 0.32), CLAY, "iron", melt=0.05),
        limb([(-0.23, -0.12, 2.02), (-0.24, -0.17, 2.28), (0, -0.19, 2.55), (0.24, -0.17, 2.28), (0.23, -0.12, 2.02)], [0.045, 0.045, 0.045, 0.045, 0.045], CLAY, "iron", melt=0.03),
        ball((0, -0.17, 2.25), (0.165, 0.12, 0.225), CLAY, "lead", melt=0.02),
        limb([(0, -0.26, 2.34), (0, -0.325, 2.23)], [0.020, 0.032], CLAY, "lead", melt=0.02),
        *[limb([(side * 0.045, -0.278, 2.295), (side * 0.085, -0.285, 2.285), (side * 0.130, -0.245, 2.300)], [0.010, 0.024, 0.008], CLAY, "lead", melt=0.008) for side in (-1, 1)],
        *[limb([(side * 0.03, -0.285, 2.355), (side * 0.085, -0.285, 2.375), (side * 0.140, -0.24, 2.350)], [0.012, 0.014, 0.010], CLAY, "lead", melt=0.01) for side in (-1, 1)],
        limb([(-0.055, -0.270, 2.140), (0, -0.290, 2.148), (0.055, -0.270, 2.140)], [0.010, 0.020, 0.010], CLAY, "lead", melt=0.008),
        *put([limb([(0, 0, 0), (0, 0, 0.06)], [0.05, 0.015], CLAY, "iron", melt=0.02)], (0, 0.02, 2.55)),
    ]


def pyre() -> Prop:
    """A pyre laid round a post with chains, the wood alight underneath, one laid here before."""
    parts = [pole([(0, 0, 0), (0.02, 0, 1.2), (-0.01, 0.01, 2.5)], [0.115, 0.105, 0.085], "charred", 8, 2, 10, 0.12), coal_bed((0, 0, 0), 0.72, 0.40, 11)]
    rng = np.random.default_rng(12)
    paints = ("bark", "charred", "dark_wood")
    for index in range(20):
        turn = 2 * np.pi * index / 20 + rng.uniform(-0.09, 0.09)
        out, up, thick = rng.uniform(0.84, 0.93), rng.uniform(0.50, 0.92), rng.uniform(0.045, 0.080)
        parts.append(pole([(out * np.cos(turn), out * np.sin(turn), thick * 0.7), (0.17 * np.cos(turn + 0.3), 0.17 * np.sin(turn + 0.3), up)], [thick, thick * 0.7], paints[index % 3], 6, seed=20 + index, rough=0.14))
    parts += [remains.lashing((x, y, 0.16), (y, -x, 0.0), 0.12, 0.10, 44 + index) for index, (x, y) in enumerate(((0.62, -0.42), (-0.70, -0.30)))]
    for index, high in enumerate((1.22, 1.72)):
        parts += remains.chain([(0.135 * np.cos(a), 0.135 * np.sin(a), high + 0.03 * np.sin(3 * a)) for a in np.linspace(0, 2 * np.pi, 9)], 0.085, 50 + index * 10)
    parts += remains.chain([(0.13, -0.05, 1.70), (0.26, -0.10, 1.40)], 0.085, 72) + remains.shackle((0.27, -0.10, 1.34), 0.060, 0.015, (0, 0, 0), 73) + remains.chain([(-0.13, -0.05, 1.70), (-0.24, -0.10, 1.46)], 0.085, 74) + remains.shackle((-0.25, -0.10, 1.40), 0.060, 0.015, (0, 0, 180), 75)
    parts += [remains.skull((0.06, -0.52, 0.52), 0.25, (-16, 8, 10), True, 240, "old_bone", 80), *remains.claw((-0.42, -0.46, 0.40), 0.24, (-30, 0, -20), 1.1, 81, "charred", 1.0), *bones([((0.42, -0.60, 0.42), (0.64, -0.28, 0.44))], 0.021, 82), *remains.parchment((0.0, -0.115, 2.12), (0, -1, 0), 0.20, 0.30, 84)]
    return Prop(parts, 1024, mud=0.1, moss=0, shade_reach=0.4, stains=(Stain("soot", (0, 0, 1.0), (0.4, 0.4, 0.9)), Stain("soot", (0, 0, 0.0), (1.0, 1.0, 0.10))))


SHAPES = {
    "grim_breaking_wheel": breaking_wheel,
    "grim_cage": cage,
    "grim_cauldron": cauldron,
    "grim_execution_block": execution_block,
    "grim_gallows": gallows,
    "grim_hanging_cage": hanging_cage,
    "grim_iron_maiden": iron_maiden,
    "grim_pyre": pyre,
    "grim_rack": rack,
    "grim_stake": stake,
    "grim_stake_row": stake_row,
}
