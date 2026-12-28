"""The black chapel, where Hell says its own mass: an altar, pews, a pulpit, an organ of bones."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from things import bell, blade
from timber import band, beam, boards
from treasure import candlestick, goblet
from walls import FRONT, facing, gothic, lancet

from infernal.bits import CLAY, beast_paw, bones, ring, round_places, rubble, screaming, spikes


def running(places: list[tuple[float, float, float, float]], seed: int, paint: str = "gore") -> list[Part]:
    """What runs down something in drops: where each begins and how far down it got."""
    return [pole([(x, y, z), (x + 0.006, y, z - drop * 0.6), (x, y, z - drop)], [0.024, 0.016, 0.026], paint, 5, seed=seed + index) for index, (x, y, z, drop) in enumerate(places)]


def black_altar() -> Prop:
    """An altar of black glass with faces pushing out of it, laid for a mass nobody survives."""
    parts = [beam((-1.5, 0, 0.09), (1.5, 0, 0.09), 1.70, 0.19, "basalt", 10, (0, 0, 1), 0, 0.03, 1), beam((-1.18, 0.10, 0.24), (1.18, 0.10, 0.24), 1.10, 0.14, "basalt", 11, (0, 0, 1), 0, 0.03, 1)]
    parts += [beam((0, 0.10, 0.28), (0, 0.10, 1.04), 2.10, 0.84, "black_marble", 12, bend=0, rough=0.02, cuts=0)]
    parts += [beam((-1.26, 0.10, 1.11), (1.26, 0.10, 1.11), 1.14, 0.15, "marble", 13, (0, 0, 1), 0, 0.02, 1)]
    parts += [screaming((x, -0.30, 0.66), 0.62, (4, 0, turn), "black_marble", 14 + index, 340, 0.55) for index, (x, turn) in enumerate(((-0.78, 8), (0.78, -8)))]
    # The cloth over its middle, down to the step.
    drop = [(0.62, 1.205), (0.10, 1.215), (-0.46, 1.205), (-0.51, 1.08), (-0.53, 0.72), (-0.52, 0.36)]
    for start, end in zip(drop, drop[1:]):
        away = (0.0, float(end[1] - start[1]), float(start[0] - end[0]))
        parts.append(beam((0, start[0], start[1]), (0, end[0], end[1]), 0.96, 0.022, "red_cloth", 18, away, 0, 0.02, 0))
    parts += [remains.rag(((-0.48, -0.530, 0.42), (0.48, -0.530, 0.42)), 0.12, "red_cloth", 19, 9, 2, 0.0, ragged=0.8, fold=0.01)]
    parts += [beam((0, -0.548, 0.98), (0, -0.548, 0.50), 0.085, 0.02, "old_gold", 20, cuts=0), beam((-0.17, -0.550, 0.63), (0.17, -0.550, 0.63), 0.085, 0.02, "old_gold", 21, cuts=0)]
    parts += [part for index, x in enumerate((-0.50, 0.50)) for part in [pole([(x, -0.55, 0.40), (x, -0.55, 0.30)], [0.012, 0.030], "old_gold", 5, seed=22 + index)]]
    parts += remains.beast_skull((0, 0.10, 1.56), 0.66, (-10, 0, 0), 560, 24) + [part for index, (x, y, size) in enumerate(((-0.86, 0.28, 0.72), (0.86, 0.28, 0.72), (-1.08, 0.02, 0.52), (1.08, 0.02, 0.52))) for part in candlestick((x, y, 1.185), size, 30 + index * 3)]
    parts += [goblet((-0.40, -0.12, 1.22), 44, "old_gold"), *blade((0.44, -0.10, 1.245), (0.94, 0.34, 0), 46), *running([(-0.92, -0.335, 1.05, 0.42), (-0.60, -0.335, 1.05, 0.28), (0.66, -0.335, 1.05, 0.36), (0.98, -0.335, 1.05, 0.55)], 50)]
    parts += [part for index, (x, y, tall) in enumerate(((-1.30, -0.58, 0.16), (-1.16, -0.66, 0.10), (-1.36, -0.40, 0.12), (1.28, -0.60, 0.14), (1.38, -0.44, 0.09))) for part in remains.candle((x, y, 0.185), tall, 0.040, 60 + index)] + [remains.skull((1.10, -0.66, 0.29), 0.22, (-10, 0, -14), True, 200, seed=70)]
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (0.55, -0.2, 1.20), (0.36, 0.30, 0.08)), Stain("blood", (0.8, -0.40, 0.30), (0.40, 0.30, 0.20)), Stain("blood", (-0.8, -0.42, 0.28), (0.35, 0.25, 0.16)), Stain("soot", (0, 0.3, 1.4), (0.3, 0.2, 0.3))))


def pew() -> Prop:
    """A pew with nails in its kneeler, so that nobody dozes, and iron for whoever would rather leave."""
    parts = boards((-1.24, -0.24, 0.50), (0, 0.50, 0), (2.48, 0, 0), 3, 0.055, "wood", 10, 0.02, 0.06) + boards((-1.24, 0.22, 0.58), (0, 0.10, 0.68), (2.48, 0, 0), 4, 0.045, "dark_wood", 14, 0.03, 0.05, broken=(2,)) + [beam((-1.30, 0.33, 1.33), (1.30, 0.33, 1.32), 0.14, 0.12, "wood", 18, cuts=2)]
    end = [(-0.30, 0.0), (0.36, 0.0), (0.38, 0.55), (0.34, 0.95), (0.36, 1.22), (0.26, 1.34), (0.16, 1.22), (0.12, 0.95), (-0.02, 0.78), (-0.24, 0.74), (-0.30, 0.62), (-0.22, 0.48)]
    for index, side in enumerate((-1, 1)):
        parts.append(panel(end if side < 0 else [*end[:4], (0.28, 1.12), (0.18, 1.02), *end[7:]], 0.12, "dark_wood", (side * 1.29, 0.05, 0), np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], -1).astype(np.float32), 20 + index))
    parts += [remains.skull((-1.29, 0.30, 1.50), 0.28, (-4, 0, -8), True, 260, "wood", 24), sculpted([ball((0, 0, 0), (0.12, 0.12, 0.14), CLAY, "wood"), limb([(0, 0, 0.1), (0.03, 0, 0.20)], [0.05, 0.01], CLAY, "wood", melt=0.03)], 0.04, 70, (1.29, 0.27, 1.17), seed=25)]
    parts += [beam((-1.18, -0.46, 0.13), (1.18, -0.46, 0.13), 0.24, 0.09, "dark_wood", 28, (0, 0, 1), cuts=1), *[beam((x, -0.46, 0.0), (x, -0.46, 0.10), 0.20, 0.10, "dark_wood", 30 + index, cuts=0) for index, x in enumerate((-1.0, 0, 1.0))]] + spikes([((x, -0.46 + 0.05 * (-1) ** index, 0.17), (x, -0.46 + 0.05 * (-1) ** index, 0.27)) for index, x in enumerate(np.linspace(-1.08, 1.08, 13))], 0.013, 34)
    parts += remains.shackle((0.50, 0.02, 0.60), 0.070, 0.016, (90, 0, 20), 50) + remains.chain([(0.50, 0.05, 0.62), (0.58, 0.14, 0.60), (0.64, 0.24, 0.86)], 0.075, 52) + [remains.rag(((-0.96, 0.20, 1.30), (-0.42, 0.20, 1.32)), 0.60, "black_cloth", 56, 7, 5, 0.06), *remains.candle((0.92, 0.32, 1.39), 0.10, 0.036, 58), *remains.parchment((0.05, 0.20, 1.05), FRONT, 0.22, 0.30, 60)]
    return Prop(parts, 1024, mud=0.25, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.2, -0.46, 0.15), (0.7, 0.15, 0.08)), Stain("blood", (0.55, 0.0, 0.52), (0.30, 0.25, 0.06))))


def pulpit() -> Prop:
    """A pulpit grown on a twisted stem, a winding stair up to it; two bony hands hold its book open."""
    parts = [lathe([(0.56, 0.0), (0.54, 0.10), (0.36, 0.20), (0.26, 0.34)], "dark_wood", 8, seed=10, smooth_skin=False)]
    # The stem is three trunks wound round each other.
    for strand in range(3):
        line = [((0.13 + 0.30 * max(0.0, share - 0.72)) * np.cos(share * 5.2 + strand * 2.094), (0.13 + 0.30 * max(0.0, share - 0.72)) * np.sin(share * 5.2 + strand * 2.094), 0.15 + share * 1.02) for share in np.linspace(0, 1, 7)]
        parts.append(pole(line, [0.13] * 7, "dark_wood", 6, 1, 12 + strand, 0.06))
    parts += [lathe([(0.0, 1.10), (0.40, 1.12), (0.66, 1.26), (0.78, 1.34), (0.76, 1.42)], "dark_wood", 8, turn=turned((0, 0, 22.5)), seed=16, smooth_skin=False)]
    for index, turn in enumerate(np.radians(np.arange(8) * 45.0 - 90)):
        out = np.array((np.cos(turn), np.sin(turn), 0.0))
        corner = np.array((np.cos(turn + 0.3927), np.sin(turn + 0.3927), 0.0))
        parts.append(beam(corner * 0.80 + (0, 0, 1.34), corner * 0.80 + (0, 0, 2.14), 0.11, 0.11, "wood", 20 + index, tuple(corner), cuts=0))
        # The way in is at the back, where the stair comes up.
        if index != 3:
            parts.append(beam(out * 0.70 + (0, 0, 1.36), out * 0.70 + (0, 0, 2.08), 0.54, 0.06, "dark_wood", 30 + index, tuple(out), 0, 0.02, 0))
            parts.append(beam(out * 0.735 + (out[1] * 0.32, out[0] * -0.32, 2.12), out * 0.735 + (-out[1] * 0.32, out[0] * 0.32, 2.12), 0.16, 0.10, "wood", 40 + index, (0, 0, 1), cuts=0))
    parts += [screaming((0.70 * np.cos(turn), 0.70 * np.sin(turn), 1.72), 0.46, (0, 0, float(np.degrees(turn)) + 90), "wood", 50 + index, 260, 0.5) for index, turn in enumerate(np.radians((-90, -135, -45, 180)))]
    parts += [beam((-0.36, 0.74, 1.30), (-0.34, 0.72, 3.46), 0.13, 0.10, "dark_wood", 60, cuts=1), beam((0.36, 0.74, 1.30), (0.34, 0.72, 3.46), 0.13, 0.10, "dark_wood", 61, cuts=1), *boards((-0.32, 0.72, 2.02), (0.64, 0, 0), (0, 0, 1.40), 4, 0.04, "wood", 62, 0.03, 0.05, broken=(2,))]
    parts += [lathe([(0.0, 3.40), (0.94, 3.40), (0.98, 3.46), (0.95, 3.54), (0.52, 3.64), (0.22, 3.80), (0.05, 4.04), (0.0, 4.10)], "dark_wood", 8, turn=turned((0, 0, 22.5)), seed=66, smooth_skin=False)] + spikes([((0.90 * np.cos(turn), 0.90 * np.sin(turn), 3.50), (0.96 * np.cos(turn), 0.96 * np.sin(turn), 3.74)) for turn in np.arange(8) * 0.785 + 0.3927], 0.022, 68)
    parts += [part for index, turn in enumerate((-1.96, -1.57, -1.10)) for part in [pole([(0.84 * np.cos(turn), 0.84 * np.sin(turn), 3.42), (0.84 * np.cos(turn), 0.84 * np.sin(turn), 3.20)], [0.006, 0.006], "rope", 3, seed=80 + index), remains.bone((0.84 * np.cos(turn), 0.84 * np.sin(turn), 3.22), (0.84 * np.cos(turn), 0.84 * np.sin(turn), 2.96 - 0.06 * index), 0.020, 84 + index)]]
    # The stair winds up its right side to the back.
    for index in range(6):
        turn = np.radians(-18 + index * 21)
        near, far = np.array((0.62 * np.cos(turn), 0.62 * np.sin(turn))), np.array((1.40 * np.cos(turn), 1.02 * np.sin(turn)))
        high = 0.20 + index * 0.215
        parts += [beam((*near, high), (*far, high), 0.34, 0.075, "wood", 90 + index, (0, 0, 1), cuts=0), beam((*(near * 0.25 + far * 0.75), 0.0), (*(near * 0.25 + far * 0.75), high), 0.085, 0.085, "dark_wood", 100 + index, cuts=0)]
    parts += book((0, -0.80, 2.27), 24, 110) + remains.claw((-0.17, -0.98, 2.10), 0.20, (-16, 14, 0), 0.6, 114, grip=1.3) + remains.claw((0.17, -0.98, 2.10), 0.20, (-16, -14, 0), 0.6, 115, grip=1.3) + remains.candle((-0.62, -0.44, 2.17), 0.14, 0.038, 116) + remains.candle((0.62, -0.44, 2.17), 0.10, 0.038, 118)
    return Prop(parts, 1024, mud=0.2, moss=0.05, shade_reach=0.4, stains=(Stain("blood", (0, -0.78, 1.9), (0.22, 0.12, 0.40)),))


def book(at: tuple[float, float, float], lean: float, seed: int, size: float = 1.0) -> list[Part]:
    """A great book lying open, leaning to the front."""
    looks = turned((lean, 0, 0))
    made = [beam((-0.27, 0, 0), (0.27, 0, 0), 0.38, 0.030, "book_cover", seed, (0, 0, 1), 0, 0.02, 0)]
    for side in (-1, 1):
        leaf = [(0.0, 0.015), (0.24, 0.015), (0.24, 0.045), (0.16, 0.070), (0.05, 0.062), (0.0, 0.030)]
        across = np.stack([(side, 0, 0), (0, 0, 1), (0, -side, 0)], -1).astype(np.float32)
        made.append(panel(leaf, 0.34, "pages", (0, 0, 0), across, seed + 2 + side))
    return all_moved([part.but(points=part.points * size) for part in made], at, looks)


def confessional() -> Prop:
    """A confessional where the listener never leaves: its eyes behind the grille, somebody's hand under a curtain."""
    parts = [beam((-1.45, 0, 0.08), (1.45, 0, 0.08), 1.30, 0.17, "dark_wood", 10, (0, 0, 1), 0, 0.03, 1), beam((0, 0.10, 0.16), (0, 0.10, 2.34), 2.58, 0.92, "pit", 11, bend=0, rough=0, cuts=0)]
    parts += boards((-1.34, 0.60, 0.14), (2.68, 0, 0), (0, 0, 2.24), 9, 0.05, "dark_wood", 12, 0.02, 0.04) + [part for side in (-1, 1) for part in boards((side * 1.34, -0.44, 0.14), (0, 1.04, 0), (0, 0, 2.24), 4, 0.05, "wood", 24 + side * 5, 0.02, 0.05)]
    parts += [beam((x, -0.50, 0.14), (x, -0.50, 2.38), 0.15, 0.17, "dark_wood", 34 + index, cuts=1) for index, x in enumerate((-1.32, -0.48, 0.48, 1.32))] + [beam((-1.50, -0.02, 2.44), (1.50, -0.02, 2.44), 1.32, 0.17, "dark_wood", 39, (0, 0, 1), 0, 0.03, 1), beam((-1.42, -0.52, 2.27), (1.42, -0.52, 2.27), 0.17, 0.13, "wood", 40, cuts=1)]
    # A pointed gable with a beast's head in it, spikes on the cornice beside.
    parts += [panel(gothic(1.16, 0.0, 0.10, 0.56), 0.80, "dark_wood", (0, 0.0, 2.50), facing(FRONT), 42), *remains.beast_skull((0, -0.50, 2.66), 0.42, (-4, 0, 0), 360, 43)] + spikes([((side * x, -0.42, 2.52), (side * x * 1.02, -0.44, 2.80)) for side in (-1, 1) for x in (0.76, 1.02, 1.28)], 0.030, 46, "dark_wood")
    parts += boards((-0.40, -0.52, 0.18), (0.80, 0, 0), (0, 0, 1.16), 4, 0.05, "wood", 52, 0.0, 0.04) + [beam((-0.40, -0.55, z), (0.40, -0.55, z), 0.10, 0.05, "dark_wood", 57 + index, cuts=0) for index, z in enumerate((0.30, 1.28))] + [beam((side * 0.33, -0.52, 1.30), (side * 0.33, -0.52, 2.20), 0.15, 0.06, "wood", 60 + side, cuts=0) for side in (-1, 1)] + [beam((-0.40, -0.52, 2.10), (0.40, -0.52, 2.10), 0.22, 0.06, "wood", 62, cuts=0)]
    parts += [pole([(x, -0.545, 1.32), (x, -0.545, 2.02)], [0.013, 0.013], "iron", 4, seed=64 + index) for index, x in enumerate((-0.17, -0.057, 0.057, 0.17))] + [pole([(-0.26, -0.545, z), (0.26, -0.545, z)], [0.013, 0.013], "iron", 4, seed=68 + index) for index, z in enumerate((1.52, 1.82))]
    # Whoever listens.
    parts += [sculpted([ball((0, 0, 0), (0.17, 0.14, 0.23), CLAY, "charred"), *[ball((side * 0.070, -0.135, 0.045), (0.034, 0.03, 0.022), CLAY, "ember", turned((0, side * -14, 0))) for side in (-1, 1)], ball((0, -0.12, -0.10), (0.07, 0.05, 0.025), CLAY, "hollow", cut=True)], 0.022, 260, (0, -0.32, 1.66), seed=72)]
    for index, side in enumerate((-1, 1)):
        parts += [pole([(side * 0.90 - 0.40, -0.56, 2.08), (side * 0.90 + 0.40, -0.56, 2.08)], [0.020, 0.020], "old_bronze", 5, seed=74 + index), remains.rag(((side * 0.90 - 0.37, -0.54, 2.08), (side * 0.90 + 0.37, -0.54, 2.08)), 1.78, "red_cloth", 76 + index, 13, 7, 0.02, ragged=0.08 if side > 0 else 0.14, fold=0.055)]
        parts += [ring((side * 0.90 + x, -0.56, 2.08), 0.032, 0.008, (0, 90, 0), "old_bronze", 7, 80 + index * 4 + place, 3) for place, x in enumerate((-0.30, -0.10, 0.10, 0.30))]
    parts += remains.claw((-0.92, -0.60, 0.21), 0.22, (84, 0, 14), 0.8, 90, "dead_skin", 0.8) + remains.candle((0.98, -0.60, 0.165), 0.12, 0.038, 92) + [remains.skull((1.22, -0.58, 0.28), 0.21, (-10, 0, -16), True, 200, seed=94), *remains.parchment((0.0, -0.585, 0.88), FRONT, 0.26, 0.38, 95)]
    return Prop(parts, 1024, mud=0.15, moss=0.05, shade_reach=0.4, stains=(Stain("blood", (-0.90, -0.55, 0.28), (0.34, 0.16, 0.22)),))


def bone_organ() -> Prop:
    """An organ whose pipes are giants' bones, a horned skull over the keys; the stool is still warm."""
    parts = [beam((0, 0.22, 0.0), (0, 0.22, 1.02), 2.96, 0.92, "dark_wood", 10, bend=0, rough=0.02, cuts=0), *boards((-1.46, -0.27, 0.05), (2.92, 0, 0), (0, 0, 0.94), 9, 0.05, "wood", 11, 0.02, 0.05), beam((-1.60, 0.15, 1.06), (1.60, 0.15, 1.06), 1.18, 0.14, "dark_wood", 21, (0, 0, 1), 0, 0.03, 1)]
    parts += [beam((side * 1.55, 0.25, 0.0), (side * 1.55, 0.25, 3.18), 0.21, 0.30, "dark_wood", 22 + side, cuts=2) for side in (-1, 1)] + [remains.skull((side * 1.55, 0.18, 3.42), 0.42, (-4, 0, side * -10), True, 300, "old_bone", 26 + side) for side in (-1, 1)]
    for index in range(9):
        x = -1.24 + index * 0.31
        tall = 1.10 + 1.42 * abs(index - 4) / 4
        if index != 4:
            paint = "bone" if index % 2 else "old_bone"
            girth = [(0.150, 0.0), (0.125, 0.10), (0.088, 0.26), (0.082, tall * 0.6), (0.095, tall - 0.24), (0.140, tall - 0.08), (0.135, tall), (0.085, tall + 0.005), (0.080, tall - 0.06), (0.0, tall - 0.06)]
            parts += [lathe(girth, paint, 9, (x, 0.24, 1.12), seed=30 + index, rough=0.06), sculpted([ball((0, 0, 0), (0.055, 0.03, 0.045), CLAY, "hollow"), ball((0, -0.012, 0.060), (0.062, 0.026, 0.018), CLAY, paint, melt=0.01)], 0.016, 60, (x, 0.155, 1.52), seed=40 + index)]
    parts += [beam((-1.44, 0.20, 1.98), (-0.50, 0.17, 1.80), 0.09, 0.05, "dark_wood", 50, cuts=0), beam((0.50, 0.17, 1.80), (1.44, 0.20, 1.98), 0.09, 0.05, "dark_wood", 51, cuts=0)] + remains.beast_skull((0, 0.02, 1.72), 1.16, (-8, 0, 0), 700, 52)
    # The keys are what fingers are made of.
    parts += [beam((-0.76, -0.50, 0.86), (0.76, -0.50, 0.86), 0.46, 0.10, "dark_wood", 56, (0, 0, 1), cuts=0), beam((-0.62, -0.60, 0.925), (0.62, -0.60, 0.925), 0.24, 0.035, "bone", 57, (0, 0, 1), 0, 0.01, 0)] + [beam((x, -0.665, 0.950), (x, -0.48, 0.950), 0.050, 0.030, "charred", 58 + index, (0, 0, 1), 0, 0, 0) for index, x in enumerate(np.linspace(-0.54, 0.54, 9))] + [pole([(x, -0.72, 0.945), (x, -0.48, 0.945)], [0.003, 0.003], "hollow", 3, seed=70 + index) for index, x in enumerate(np.linspace(-0.48, 0.48, 8))]
    parts += [beam((side * 0.68, -0.62, 0.0), (side * 0.68, -0.62, 0.82), 0.11, 0.11, "wood", 80 + side, cuts=0) for side in (-1, 1)] + [beam((-0.45, -1.13, 0.50), (0.45, -1.13, 0.50), 0.36, 0.07, "wood", 83, (0, 0, 1), cuts=1), *[beam((side * 0.36, -1.13, 0.0), (side * 0.36, -1.13, 0.48), 0.30, 0.08, "dark_wood", 85 + side, (1, 0, 0), cuts=0) for side in (-1, 1)]]
    parts += [part for index, (x, y, tall) in enumerate(((-1.36, -0.32, 0.18), (-1.20, -0.36, 0.11), (1.34, -0.32, 0.15), (0.66, -0.36, 0.10))) for part in remains.candle((x, y, 1.13 if abs(x) > 1 else 0.91), tall, 0.040, 90 + index)] + remains.claw((-0.30, -0.74, 0.96), 0.19, (70, 0, 0), 0.5, 96, grip=0.8) + [*remains.parchment((0.34, -0.33, 1.02), (0, -0.8, 0.6), 0.24, 0.20, 97), remains.rag(((-0.30, -1.26, 0.53), (0.30, -1.26, 0.53)), 0.26, "red_cloth", 98, 7, 3, 0.02)]
    return Prop(parts, 1024, mud=0.15, moss=0.05, shade_reach=0.5, stains=(Stain("blood", (0.1, -0.60, 0.92), (0.40, 0.16, 0.06)), Stain("soot", (0, 0.4, 2.4), (0.9, 0.3, 0.7))))


def chapel_window() -> Prop:
    """One wall of a ruined chapel still standing, its window lit red from nowhere, a saint beside it without a face."""
    left = [(-1.80, 0.0), (-0.92, 0.0), (-0.92, 2.28), (-0.70, 2.78), (-0.36, 3.24), (-0.66, 3.30), (-1.02, 3.18), (-1.40, 3.30), (-1.80, 3.12)]
    right = [(0.92, 0.0), (1.80, 0.0), (1.80, 2.18), (1.52, 2.42), (1.30, 2.36), (1.12, 2.74), (0.88, 2.70), (0.70, 2.86), (0.66, 2.80), (0.92, 2.28)]
    parts = [panel(left, 0.52, "dis_brick", (0, 0, 0), facing(FRONT), 10), panel(right, 0.52, "dis_brick", (0, 0, 0), facing(FRONT), 11), panel([(-0.95, 0.0), (0.95, 0.0), (0.95, 0.95), (-0.95, 0.95)], 0.58, "dis_brick", (0, 0, 0), facing(FRONT), 12), beam((-1.04, -0.02, 1.00), (1.04, -0.02, 1.00), 0.78, 0.15, "cave_stone", 13, (0, 0, 1), 0, 0.03, 1)]
    arch = gothic(2.02, 1.06, 2.26, 3.60, 5)
    course = [*arch[1:], arch[0]]
    for index, ((x0, z0), (x1, z1)) in enumerate(zip(course, course[1:])):
        middle = np.array(((x0 + x1) / 2, 0, (z0 + z1) / 2))
        parts.append(beam((x0, 0, z0), (x1, 0, z1), 0.66, 0.24, "cave_stone", 20 + index, tuple(middle - (0, 0, 2.0) if z0 > 2.2 or z1 > 2.2 else (np.sign(x0), 0, 0)), 0, 0.04, 0))
    parts += lancet((0, 0.05, 2.28), FRONT, 1.82, 2.44, 40) + [limb_of_stone([(side * 0.86, -0.06, 2.24), (side * 0.52, -0.06, 2.62), (0, -0.06, 2.70)], 44 + side) for side in (-1, 1)] + [ring((0, -0.04, 2.98), 0.17, 0.036, (90, 0, 0), "cave_stone", 10, 47)]
    parts += [beam((-1.84, 0, 3.24), (-0.98, 0, 3.26), 0.64, 0.14, "cave_stone", 50, (0, 0, 1), 0, 0.06, 1, ("sawn", "broken"))]
    # The saint's niche: robe, folded hands, and a face somebody took a hammer to.
    saint = [limb([(0, 0, 0), (0, 0.02, 0.60), (0, 0, 0.98)], [(0.17, 0.13), (0.14, 0.11), (0.17, 0.10)], CLAY, "cave_stone"), ball((0, -0.02, 1.20), (0.095, 0.10, 0.12), CLAY, "cave_stone", melt=0.03), limb([(-0.16, -0.02, 0.92), (-0.10, -0.16, 0.76), (0, -0.19, 0.88)], [0.055, 0.05, 0.035], CLAY, "cave_stone", melt=0.03), limb([(0.16, -0.02, 0.92), (0.10, -0.16, 0.76), (0, -0.19, 0.88)], [0.055, 0.05, 0.035], CLAY, "cave_stone", melt=0.03), ball((0.01, -0.12, 1.20), (0.075, 0.06, 0.085), CLAY, "hollow", melt=0.02, cut=True)]
    saint += [limb([(x, -0.12, 0.62), (x * 1.3, -0.14, 0.02)], [0.018, 0.032], CLAY, "cave_stone", melt=0.02) for x in (-0.10, -0.03, 0.04, 0.11)]
    parts += [sculpted(saint, 0.028, 460, (-1.36, -0.34, 1.12), seed=54), beam((-1.60, -0.34, 1.05), (-1.12, -0.34, 1.05), 0.34, 0.12, "cave_stone", 55, (0, 0, 1), 0, 0.05, 0), ring((-1.36, -0.24, 2.34), 0.13, 0.014, (90, 0, 0), "old_gold", 11, 56)]
    parts += rubble([(1.56, -0.62, 0.13, 0.34), (0.96, -0.76, 0.10, 0.22), (1.86, -0.40, 0.08, 0.17), (0.55, -0.55, 0.06, 0.13)], 60, "dis_brick", 70) + remains.chain([(1.36, -0.30, 1.72), (1.40, -0.34, 1.20)], 0.11, 66) + remains.claw((1.40, -0.34, 1.16), 0.20, (180, 0, 0), 0.7, 68)
    parts += [part for index, (x, tall) in enumerate(((-0.62, 0.16), (-0.46, 0.10), (0.36, 0.13), (0.60, 0.08), (0.50, 0.18))) for part in remains.candle((x, -0.30, 1.07), tall, 0.036, 70 + index)] + [remains.skull((0.02, -0.28, 1.20), 0.24, (-8, 0, 6), True, 230, seed=80), remains.rag(((-0.34, -0.42, 1.07), (0.30, -0.42, 1.07)), 0.52, "black_cloth", 81, 8, 4, 0.02)]
    return Prop(parts, 1024, mud=0.3, moss=0.35, shade_reach=0.5, stains=(Stain("soot", (0, -0.2, 3.3), (0.8, 0.4, 0.4)), Stain("soot", (1.4, 0, 2.3), (0.5, 0.4, 0.4))))


def limb_of_stone(points: list[tuple[float, float, float]], seed: int) -> Part:
    """A bar of a window's tracery."""
    return pole(points, [0.036] * len(points), "cave_stone", 5, 1, seed, 0.06)


def blood_font() -> Prop:
    """A baptismal font brimming with blood, four who were held under for too long round its foot."""
    parts = [lathe([(0.62, 0.0), (0.60, 0.09), (0.50, 0.14), (0.49, 0.20)], "marble", 8, seed=10, smooth_skin=False), lathe([(0.49, 0.18), (0.27, 0.30), (0.21, 0.50), (0.23, 0.66), (0.40, 0.82), (0.62, 0.92), (0.67, 1.00), (0.68, 1.13), (0.655, 1.15), (0.57, 1.15), (0.55, 1.08), (0.0, 1.05)], "marble", 16, seed=11, rough=0.015), lathe([(0.550, 1.078), (0.0, 1.08)], "gore", 12, seed=12)]
    parts += [screaming((0.47 * np.cos(turn), 0.47 * np.sin(turn), 0.92), 0.30, (-26, 0, float(np.degrees(turn)) + 90), "marble", 14 + index, 200, 0.6) for index, turn in enumerate(np.radians((-90, 0, 90, 180)))]
    parts += [remains.skull((x, y, 0.32), 0.27, (-8, 0, turn), True, 230, seed=20 + index) for index, (x, y, _, turn) in enumerate(round_places(4, 0.38, 0, 45))] + running([(0.690 * np.cos(turn), 0.690 * np.sin(turn), 1.14, drop) for turn, drop in ((-1.95, 0.36), (-1.12, 0.22), (-2.5, 0.28), (-0.5, 0.34), (0.8, 0.26), (2.4, 0.32))], 30)
    parts += remains.claw((0.40, -0.44, 1.16), 0.19, (30, 0, -138), 0.4, 40, "dead_skin", 1.5) + [part for index, (x, y) in enumerate(((-0.50, -0.30), (0.52, 0.28))) for part in remains.candle((x, y, 0.09), 0.10, 0.032, 42 + index)]
    return Prop(parts, 512, mud=0.15, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0.0, -0.55, 1.05), (0.40, 0.25, 0.22)), Stain("blood", (0.3, -0.4, 0.1), (0.40, 0.30, 0.12)), Stain("blood", (-0.55, 0.2, 1.05), (0.2, 0.4, 0.2))))


def candelabrum() -> Prop:
    """A candlestick taller than a man: a backbone on beast's feet, five dead hands holding up the light."""
    parts = [part for index, turn in enumerate((0, 120, 240)) for part in (beast_paw((0.27 * np.sin(np.radians(turn)), -0.27 * np.cos(np.radians(turn)), 0.0), turn, 0.20, 10 + index, "old_bronze"), pole([(0.20 * np.sin(np.radians(turn)), -0.20 * np.cos(np.radians(turn)), 0.17), (0.11 * np.sin(np.radians(turn)), -0.11 * np.cos(np.radians(turn)), 0.34), (0.0, 0.0, 0.44)], [0.040, 0.045, 0.050], "old_bronze", 6, 1, 14 + index))]
    # The backbone: a rod and what is threaded on it.
    parts += [pole([(0, 0, 0.38), (0.015, 0, 1.0), (0, 0, 1.96)], [0.030, 0.026, 0.024], "old_bronze", 6, 1, 20)] + [sculpted([ball((0, 0, 0), (0.062, 0.055, 0.038), CLAY, "old_bronze"), *[limb([(side * 0.04, 0.0, 0.0), (side * 0.115, 0.02, 0.018)], [0.020, 0.010], CLAY, "old_bronze", melt=0.01) for side in (-1, 1)], limb([(0, 0.04, 0), (0, 0.10, -0.018)], [0.020, 0.010], CLAY, "old_bronze", melt=0.01)], 0.022, 60, (0.012 * np.sin(z * 3), 0, z), seed=22 + index) for index, z in enumerate(np.arange(0.52, 1.40, 0.098))]
    parts += [remains.skull((0, -0.045, 1.53), 0.25, (-2, 0, 0), True, 280, "old_bronze", 40)]
    for index, (x, z) in enumerate(((-0.66, 1.76), (-0.34, 1.90), (0.0, 2.06), (0.34, 1.90), (0.66, 1.76))):
        if x:
            parts.append(pole([(0, 0.02, 1.42 + 0.10 * (abs(x) < 0.5)), (x * 0.55, 0.03, 1.34 + 0.16 * (abs(x) < 0.5)), (x * 0.98, 0.01, z - 0.26), (x, 0, z - 0.08)], [0.032, 0.026, 0.024, 0.026], "old_bronze", 6, 2, 44 + index))
        parts += remains.claw((x, 0.0, z - 0.09), 0.17, (0, 0, x * 40), 0.0, 50 + index, "old_bronze", 1.0) + remains.candle((x, -0.030, z - 0.015), 0.26 - 0.05 * (index % 2), 0.040, 56 + index)
        parts += [pole([(x + dx, -0.035, z + 0.02), (x + dx * 1.1, -0.04, z - long)], [0.015, 0.003], "wax", 4, seed=62 + index * 2) for dx, long in ((0.030, 0.22), (-0.026, 0.12))]
    parts += [remains.rag(((-0.10, -0.06, 1.38), (0.10, -0.06, 1.38)), 0.5, "black_cloth", 80, 5, 5, 0.03, ragged=0.6), ring((0, 0, 1.40), 0.085, 0.016, seed=81), *remains.chain([(0.08, 0, 1.40), (0.16, -0.08, 1.02), (0.12, -0.14, 0.60)], 0.055, 82)]
    return Prop(parts, 512, mud=0.1, moss=0.0, shade_reach=0.2, stains=(Stain("blood", (0, -0.05, 1.45), (0.12, 0.12, 0.16)),))


def bell_frame() -> Prop:
    """A great bell between raking posts; what rings in it is a tongue."""
    parts = [beam((x * 1.20, y * 0.78, 0.0), (x * 0.96, y * 0.05, 2.80), 0.19, 0.19, "dark_wood", 10 + index, cuts=2, rough=0.09) for index, (x, y) in enumerate((x, y) for x in (-1, 1) for y in (-1, 1))]
    parts += [beam((-1.30, 0, 2.86), (1.30, 0, 2.84), 0.27, 0.26, "wood", 15, cuts=2, rough=0.08)] + [beam((side * 1.14, -0.62, 0.56), (side * 1.14, 0.62, 0.56), 0.13, 0.12, "wood", 17 + side, (side, 0, 0), cuts=1) for side in (-1, 1)] + [remains.lashing((side * 0.97, 0, 2.72), (0, 0, 1), 0.17, 0.16, 20 + side) for side in (-1, 1)]
    parts += [part for part in bell((0, 0, 2.60), 1.74, 24, "old_bronze") if part.paint != "iron"] + [beam((-0.24, 0, 2.66), (0.24, 0, 2.66), 0.20, 0.30, "iron", 27, cuts=0), *[pole([(x, -0.17, 2.52), (x, -0.17, 2.98), (x, 0.17, 2.98), (x, 0.17, 2.52)], [0.022] * 4, "iron", 4, seed=28 + index) for index, x in enumerate((-0.16, 0.16))]]
    parts += [band(0.585, (0, 0, 1.68), 0.09, 0.02, sides=14, seed=30).but(paint="old_gold"), band(0.500, (0, 0, 2.02), 0.05, 0.02, sides=14, seed=31).but(paint="old_gold"), *[remains.skull((0.52 * np.cos(turn), 0.52 * np.sin(turn), 1.86), 0.22, (0, 0, float(np.degrees(turn)) + 90), False, 170, "old_bronze", 32 + index) for index, turn in enumerate(np.radians((-90, -40, -140, 0, 180, 60, 120)))]]
    parts += [sculpted([limb([(0, 0.02, 2.0), (0.02, -0.02, 1.50), (-0.02, -0.12, 1.16), (0, -0.26, 0.92)], [(0.10, 0.07), (0.14, 0.09), (0.17, 0.07), (0.05, 0.03)], CLAY, "flesh"), limb([(0.02, -0.07, 1.44), (-0.02, -0.17, 1.14), (0, -0.27, 0.95)], [0.012, 0.014, 0.008], CLAY, "gore", melt=0.01, cut=True)], 0.04, 260, seed=40)]
    parts += [remains.rope([(0.62, 0, 2.86), (0.86, -0.12, 1.90), (0.84, -0.20, 1.02), (0.88, -0.16, 0.42)], 0.024, 3, 42), remains.rope([(0.88, -0.16, 0.44), (0.88, -0.16, 0.34)], 0.045, 1, 43), *remains.claw((0.85, -0.24, 1.22), 0.21, (4, 0, 190), 0.5, 44, grip=2.0), remains.skull((-1.12, -0.74, 0.92), 0.26, (-6, 0, -12), True, 230, seed=45)]
    parts += spikes([((x, 0, 2.97), (x * 1.01, 0, 3.12)) for x in (-1.1, -0.8, 0.8, 1.1)], 0.022, 46) + [*bones([((-0.62, -0.30, 0.03), (-0.26, -0.44, 0.03))], 0.024, 50), slab_of_mud(52)]
    return Prop(parts, 1024, mud=0.35, moss=0.15, shade_reach=0.4, stains=(Stain("blood", (0, -0.2, 0.9), (0.22, 0.25, 0.25)),))


def slab_of_mud(seed: int) -> Part:
    """What dripped off the tongue."""
    return sculpted([slab((0, -0.25, 0.0), (0.30, 0.22, 0.018), CLAY, "gore", rounding=0.015), ball((0.22, -0.40, 0.0), (0.16, 0.12, 0.018), CLAY, "gore", melt=0.03)], 0.05, 50, seed=seed)


SHAPES = {
    "grim_bell_frame": bell_frame,
    "grim_black_altar": black_altar,
    "grim_blood_font": blood_font,
    "grim_bone_organ": bone_organ,
    "grim_candelabrum": candelabrum,
    "grim_chapel_window": chapel_window,
    "grim_confessional": confessional,
    "grim_pew": pew,
    "grim_pulpit": pulpit,
}
