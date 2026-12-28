"""The arena of the damned: they fight for the pleasure of an audience that has been dead longer than they have."""
import numpy as np

import remains
from forms import ball, cut_off, limb, slab
from part import Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from tents import cloth_between
from things import halberd, scaled
from timber import band, beam, boards
from treasure import candlestick
from walls import FRONT, facing

from infernal.bits import CLAY, arm, beast_paw, boulder, devil_face, flames, put, ring, rubble, screaming, spikes, sword
from infernal.chapel import running
from infernal.fair import horned
from infernal.forge import helmet
from infernal.siege import shield


def skull_stand() -> Prop:
    """Three steps of a grandstand, every seat taken, a torn banner behind the best places."""
    rng = np.random.default_rng(6)
    parts = []
    for step in range(3):
        y, z = -0.70 + step * 0.72, 0.50 + step * 0.52
        parts += [beam((-1.66, y, z / 2 - 0.04), (1.66, y, z / 2 - 0.04), z - 0.08, 0.72, "sand_blocks", 10 + step, cuts=2, rough=0.02), beam((-1.71, y - 0.03, z - 0.04), (1.71, y - 0.03, z - 0.04), 0.78, 0.10, "sandstone", 14 + step, (0, 0, 1), cuts=4, rough=0.03)]
        count = 6 - step % 2
        for seat in range(count):
            x = (seat - (count - 1) / 2) * 0.56 + rng.uniform(-0.04, 0.04)
            turn, seed = rng.uniform(-22, 22), 20 + step * 20 + seat * 3
            if (seat, step) in ((1, 1), (4, 2)):
                parts += all_moved(horned((0, 0, 0), 0.36, seed), (x, y - 0.06, z + 0.19), turned((0, 0, turn)))
            elif (seat, step) == (3, 0):
                parts += [*helmet((x, y - 0.06, z + 0.17), (0, 0, turn), 0.95, seed)]
            else:
                parts.append(remains.skull((x, y - 0.06, z + 0.15), rng.uniform(0.28, 0.34), (rng.uniform(-8, 2), rng.uniform(-8, 8), turn), bool(rng.uniform() < 0.75), 250, "bone" if (seat + step) % 3 else "old_bone", seed))
    # Two of them have more left than a skull.
    parts += [*remains.claw((-0.60, -1.02, 0.56), 0.20, (-70, 0, 0), 0.8, 90), *remains.claw((0.72, -0.30, 1.10), 0.20, (-60, 0, -10), 0.8, 92), *remains.candle((-1.48, -0.92, 0.50), 0.13, 0.036, 94), *remains.candle((1.44, -0.20, 1.02), 0.10, 0.034, 96), screaming((0, -1.07, 0.24), 0.36, (0, 0, 0), "sandstone", 98, 240, 0.7)]
    parts += [pole([(side * 1.56, 1.08, 0.0), (side * 1.53, 1.08, 1.70), (side * 1.55, 1.08, 3.28)], [0.060, 0.052, 0.044], "dark_wood", 7, seed=100 + side, rough=0.06) for side in (-1, 1)] + [pole([(-1.62, 1.05, 3.16), (0, 1.05, 3.12), (1.62, 1.05, 3.17)], [0.036, 0.040, 0.036], "wood", 6, seed=103, rough=0.06)]
    parts += [remains.rag(((-1.42, 1.0, 3.13), (1.42, 1.0, 3.14)), 1.22, "red_cloth", 104, 15, 7, 0.14, ragged=0.55, fold=0.06), screaming((0, 0.95, 2.72), 0.50, (0, 0, 0), "old_gold", 105, 300, 0.9)] + [remains.lashing((x, 1.03, 3.14), (1, 0, 0), 0.05, 0.05, 106 + index) for index, x in enumerate((-1.36, -0.70, 0.0, 0.70, 1.36))]
    parts += running([(0.28, -1.09, 0.44, 0.34), (0.40, -1.09, 0.44, 0.22)], 120)
    return Prop(parts, 1024, mud=0.45, moss=0.25, shade_reach=0.4, stains=(Stain("blood", (0.34, -0.85, 0.5), (0.35, 0.25, 0.12)), Stain("soot", (-1.48, -0.7, 0.75), (0.25, 0.25, 0.3))))


def arena_gate() -> Prop:
    """A gate with its portcullis half up: whatever comes next is already awake behind it."""
    parts = []
    for side in (-1, 1):
        for row in range(8):
            wide, deep, z = 1.10 - row * 0.024, 1.16 - row * 0.020, 0.20 + row * 0.40
            parts.append(beam((side * 1.50 - wide / 2, 0.10, z), (side * 1.50 + wide / 2, 0.10, z), 0.405, deep, "sand_blocks", 10 + row + 10 * (side > 0), cuts=1, rough=0.022))
        parts += [beam((side * 1.50 - 0.60, 0.10, 0.10), (side * 1.50 + 0.52, 0.10, 0.10), 1.22, 0.20, "sandstone", 30 + side, (0, 0, 1), cuts=1, rough=0.03), beam((side * 1.50 - 0.54, 0.10, 2.80), (side * 1.50 + 0.54, 0.10, 2.80), 1.12, 0.13, "sandstone", 33 + side, (0, 0, 1), cuts=1, rough=0.03)]
    parts += [beam((-1.95, 0.10, 3.08), (1.95, 0.10, 3.08), 0.44, 0.98, "sand_blocks", 36, cuts=4, rough=0.02), beam((-1.99, 0.10, 3.33), (1.99, 0.10, 3.33), 1.08, 0.12, "sandstone", 37, (0, 0, 1), cuts=4, rough=0.03)] + [beam((x, 0.10, 3.36), (x, 0.10, 3.84 - (0.24 if index == 3 else 0)), 0.42, 0.92, "sand_blocks", 38 + index, cuts=0, rough=0.03) for index, x in enumerate((-1.70, -0.86, 0.0, 0.84, 1.68))]
    # The dark behind, and what looks out of it.
    parts += [panel([(-1.0, 0.0), (1.0, 0.0), (1.0, 2.90), (-1.0, 2.90)], 0.06, "pit", (0, 0.50, 0), facing(FRONT), 50), sculpted([ball((0, 0, 0), (0.24, 0.16, 0.20), CLAY, "charred"), limb([(0, -0.10, -0.04), (0, -0.26, -0.09)], [0.11, 0.075], CLAY, "charred", melt=0.05), *[ball((s * 0.10, -0.15, 0.05), (0.040, 0.030, 0.026), CLAY, "ember", melt=0.006) for s in (-1, 1)], *[limb([(s * 0.14, 0, 0.12), (s * 0.32, -0.02, 0.22), (s * 0.36, -0.06, 0.42)], [0.06, 0.045, 0.008], CLAY, "goat_horn", melt=0.02) for s in (-1, 1)]], 0.030, 420, (-0.10, 0.30, 0.74), turned((10, 0, 8)), 1.1, 51)]
    parts += [pole([(x, -0.20, 2.92), (x, -0.20, 1.10), (x, -0.20, 0.80)], [0.040, 0.044, 0.006], "iron", 5, seed=54 + index, rough=0.04) for index, x in enumerate((-0.80, -0.48, -0.16, 0.16, 0.48, 0.80))] + [beam((-0.97, -0.235, z), (0.97, -0.235, z), 0.095, 0.035, "iron", 62 + index, cuts=1) for index, z in enumerate((1.30, 1.90, 2.50))] + [remains.nail((x, -0.262, z), FRONT, 0.024, 66) for x in (-0.80, -0.48, -0.16, 0.16, 0.48, 0.80) for z in (1.30, 1.90, 2.50)]
    # The one it last came down on.
    parts += [arm((0.52, -0.40, 0.12), (62, 0, -24), 0.52, 90, triangles=260, grip=0.6), remains.skull((0.16, -0.52, 0.14), 0.27, (-14, 0, 16), True, 250, seed=91), *remains.claw((-0.42, -0.28, 1.36), 0.20, (-20, 0, 6), 1.2, 92)]
    parts += all_moved(horned((0, 0, 0), 0.62, 100), (0, -0.56, 3.12)) + remains.chain([(-0.92, -0.42, 3.02), (-0.40, -0.54, 2.74), (0.0, -0.58, 2.86), (0.40, -0.54, 2.74), (0.92, -0.42, 3.02)], 0.12, 104)
    for side in (-1, 1):
        parts += [pole([(side * 1.50, -0.44, 1.70), (side * 1.50, -0.70, 1.82), (side * 1.50, -0.80, 2.06)], [0.030, 0.034, 0.036], "iron", 6, seed=110 + side), lathe([(0.035, 0.0), (0.10, 0.10), (0.105, 0.16), (0.0, 0.13)], "iron", 8, (side * 1.50, -0.80, 2.02), seed=112 + side), *flames((side * 1.50, -0.80, 2.12), 0.42, 114 + side), screaming((side * 1.50, -0.48, 0.98), 0.50, (0, 0, 0), "sandstone", 118 + side, 300, 0.8)]
    parts += [*remains.parchment((1.16, -0.49, 1.72), FRONT, 0.22, 0.34, 124), *remains.candle((-1.20, -0.52, 0.20), 0.13, 0.038, 126)]
    stains = (Stain("soot", (-1.5, -0.55, 2.6), (0.35, 0.3, 0.5)), Stain("soot", (1.5, -0.55, 2.6), (0.35, 0.3, 0.5)), Stain("blood", (0.35, -0.4, 0.05), (0.5, 0.35, 0.15)), Stain("blood", (0.0, -0.3, 1.1), (0.7, 0.12, 0.35)))
    return Prop(parts, 2048, mud=0.45, moss=0.2, shade_reach=0.5, stains=stains)


def champion_statue() -> Prop:
    """The statue of a champion holding up a sword; the crowd took its head, and somebody else's was put back."""
    stone = "marble"
    parts = [beam((-0.74, 0, 0.30), (0.74, 0, 0.30), 0.60, 1.36, "sand_blocks", 10, cuts=1, rough=0.02), beam((-0.81, 0, 0.06), (0.81, 0, 0.06), 1.53, 0.13, "sandstone", 11, (0, 0, 1), cuts=2, rough=0.03), beam((-0.82, 0, 0.80), (0.82, 0, 0.80), 1.53, 0.14, "marble", 12, (0, 0, 1), cuts=2, rough=0.02), beam((-0.76, 0, 0.67), (0.76, 0, 0.67), 1.44, 0.14, "sandstone", 13, (0, 0, 1), cuts=1, rough=0.02)]
    body = [ball((0, 0, 1.98), (0.27, 0.19, 0.20), CLAY, stone), limb([(0, 0.0, 1.98), (0, -0.01, 2.24), (0, 0.0, 2.50)], [(0.235, 0.165), (0.240, 0.165), (0.33, 0.185)], CLAY, stone, melt=0.05), *[ball((side * 0.145, -0.135, 2.50), (0.150, 0.075, 0.105), CLAY, stone, melt=0.03) for side in (-1, 1)], *[ball((side * 0.065, -0.150, 2.32 - row * 0.115), (0.058, 0.030, 0.048), CLAY, stone, melt=0.02) for side in (-1, 1) for row in range(3)], limb([(0, 0.02, 2.58), (0.01, 0.01, 2.76)], [0.115, 0.095], CLAY, stone, melt=0.05)]
    body += [limb([(-0.14, -0.01, 1.92), (-0.21, -0.10, 1.46), (-0.22, 0.02, 0.98)], [0.155, 0.110, 0.070], CLAY, stone, melt=0.05), limb([(0.14, 0.02, 1.92), (0.21, 0.12, 1.45), (0.24, 0.24, 0.98)], [0.155, 0.110, 0.070], CLAY, stone, melt=0.05), ball((-0.24, -0.08, 0.92), (0.085, 0.18, 0.065), CLAY, stone, melt=0.05), ball((0.27, 0.14, 0.92), (0.085, 0.18, 0.065), CLAY, stone, turned((0, 0, 14)), melt=0.05)]
    # One arm up with the sword, one behind the shield.
    body += [limb([(0.32, 0, 2.60), (0.58, -0.02, 2.86), (0.60, -0.08, 3.30)], [0.135, 0.105, 0.068], CLAY, stone, melt=0.06), limb([(-0.32, 0, 2.58), (-0.58, -0.04, 2.34), (-0.66, -0.26, 2.12)], [0.135, 0.100, 0.070], CLAY, stone, melt=0.06), ball((0.60, -0.09, 3.42), (0.085, 0.085, 0.095), CLAY, stone, melt=0.03)]
    # A kilt of straps, the crowd's chisel marks at the neck.
    body += [limb([(0.25 * np.sin(a), -0.20 * np.cos(a), 1.98), (0.33 * np.sin(a), -0.27 * np.cos(a), 1.56)], [0.062, 0.058], CLAY, stone, melt=0.012) for a in np.linspace(0, 2 * np.pi, 13, endpoint=False)] + [cut_off((0.0, 0, 2.735), (0.2, -0.15, 1.0), 0.4, CLAY, stone), limb([(-0.30, -0.24, 2.60), (-0.10, -0.24, 2.42), (0.02, -0.22, 2.20), (0.20, -0.21, 2.06)], [0.014, 0.018, 0.013, 0.004], CLAY, "pit", cut=True, lined=True)]
    parts += [sculpted(body, 0.034, 2400, seed=14), band(0.265, (0, 0, 1.99), 0.11, 0.025, sides=14, seed=15).but(paint="old_bronze"), screaming((0, -0.235, 1.98), 0.24, (0, 0, 0), "old_bronze", 16, 200, 0.7)]
    parts += all_moved(horned((0, 0, 0), 0.42, 17), (0.02, -0.04, 2.90), turned((6, 0, -8))) + [remains.rope([(-0.10, -0.12, 2.76), (0.12, -0.13, 2.74), (0.15, 0.06, 2.76), (-0.08, 0.12, 2.76), (-0.10, -0.12, 2.76)], 0.020, 4, 20)]
    parts += [part for part in sword((0.34, -0.12, 4.74), (0.655, -0.085, 3.20), 22, wide=0.10)]
    parts += [lathe([(0.0, 0.17), (0.10, 0.15), (0.13, 0.09), (0.40, 0.06), (0.47, 0.0), (0.0, -0.02)], "old_bronze", 18, (-0.72, -0.34, 2.08), turned((90, 0, -10)), 30, 0.012), screaming((-0.755, -0.51, 2.10), 0.30, (0, 0, -10), "old_bronze", 31, 240, 0.8)]
    parts += running([(0.05, -0.17, 2.66, 0.40), (-0.06, -0.16, 2.62, 0.22)], 34) + [part for index, (x, y, turn) in enumerate(((-0.52, -0.62, -16), (0.30, -0.66, 10), (0.58, -0.50, 24))) for part in (remains.skull((x, y, 0.99), 0.24, (-6, 0, turn), index != 1, 220, ("bone", "old_bone", "bone")[index], 40 + index),)] + [*remains.candle((-0.20, -0.64, 0.87), 0.14, 0.036, 44), *remains.candle((-0.06, -0.68, 0.87), 0.08, 0.034, 46), *remains.parchment((0, -0.69, 0.52), FRONT, 0.42, 0.30, 48), *remains.chain([(-0.74, -0.52, 0.72), (-0.80, -0.70, 0.36), (-0.62, -0.76, 0.04)], 0.09, 50)]
    return Prop(parts, 1024, mud=0.35, moss=0.35, shade_reach=0.45, stains=(Stain("blood", (0.02, -0.1, 2.60), (0.22, 0.2, 0.22)), Stain("blood", (0.35, -0.1, 4.3), (0.2, 0.1, 0.35))))


def death_gong() -> Prop:
    """A bronze gong as wide as a man is tall in a black frame, struck when a round ends, or a fighter."""
    middle = (0.0, 0.0, 1.50)
    parts = [beam((side * 1.17, 0, 0.0), (side * 1.06, 0, 2.70), 0.22, 0.21, "dark_wood", 10 + side, cuts=3, rough=0.05) for side in (-1, 1)] + [beam((side * 1.16, -0.54, 0.09), (side * 1.16, 0.54, 0.09), 0.26, 0.18, "dark_wood", 13 + side, (0, 0, 1), cuts=1) for side in (-1, 1)] + [beam((side * 1.13, way * 0.42, 0.16), (side * 1.12, way * 0.06, 0.80), 0.12, 0.11, "wood", 16 + side + 3 * way, (side, 0, 0), cuts=0) for side in (-1, 1) for way in (-1, 1)] + [beam((-1.44, 0, 2.76), (1.44, 0, 2.76), 0.27, 0.26, "red_boards", 24, cuts=3, rough=0.05)]
    parts += [pole([(side * 1.40, 0, 2.78), (side * 1.58, 0, 2.86), (side * 1.68, -0.02, 3.06), (side * 1.66, -0.04, 3.28)], [0.105, 0.085, 0.055, 0.006], "goat_horn", 7, 2, 26 + side) for side in (-1, 1)]
    gong = [ball((0, 0.02, 0), (0.86, 0.060, 0.86), CLAY, "old_bronze"), *[ball((0.70 * np.sin(a), -0.045, 0.70 * np.cos(a)), (0.052, 0.030, 0.052), CLAY, "old_bronze", melt=0.02) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)], *put(devil_face("old_bronze"), (0, -0.02, 0), 0.92)]
    parts += [sculpted(gong, 0.040, 1450, middle, seed=30), ring((0, 0.02, 1.50), 0.845, 0.050, (90, 0, 0), "old_bronze", 24, 31, 6), ring((0, -0.045, 1.50), 0.565, 0.022, (90, 0, 0), "old_bronze", 20, 32)]
    parts += [part for side in (-1, 1) for part in remains.chain([(side * 0.56, 0, 2.66), (side * 0.50, 0.01, 2.16)], 0.12, 34 + side)] + [remains.skull((0, -0.02, 3.08), 0.42, (-2, 0, 0), True, 380, seed=38), *spikes([((x, 0, 2.86), (x, 0, 3.06)) for x in (-0.98, -0.66, -0.36, 0.36, 0.66, 0.98)], 0.026, 39)]
    # The mallet is somebody's thigh with its end wrapped.
    parts += [remains.bone((1.02, -0.44, 0.08), (0.74, -0.30, 1.02), 0.052, 50), sculpted([ball((0, 0, 0), (0.17, 0.17, 0.18), CLAY, "bandage")], 0.05, 110, (0.70, -0.28, 1.10), seed=51), remains.lashing((0.745, -0.302, 0.96), (-0.28, 0.14, 0.94), 0.062, 0.10, 52)]
    parts += [remains.skull((-1.14, -0.40, 0.30), 0.25, (-6, 0, -18), True, 230, seed=54), *remains.candle((-1.20, -0.26, 0.18), 0.12, 0.034, 55), *remains.parchment((-1.10, -0.13, 1.72), FRONT, 0.20, 0.32, 57), remains.rag(((0.92, -0.14, 2.64), (1.20, -0.14, 2.64)), 0.80, "red_cloth", 59, 5, 6, 0.03, ragged=0.7)]
    return Prop(parts, 1024, mud=0.35, moss=0.05, shade_reach=0.35, stains=(Stain("blood", (0.70, -0.3, 1.08), (0.2, 0.2, 0.2)), Stain("blood", (0.42, -0.1, 1.25), (0.25, 0.1, 0.35))))


def skull_abacus() -> Prop:
    """The scoreboard: two rows of skulls on rods, bare ones for one side, bloody ones for the other."""
    parts = [beam((side * 1.36, 0, 0.0), (side * 1.35, 0, 2.80), 0.19, 0.18, "dark_wood", 10 + side, cuts=3, rough=0.05) for side in (-1, 1)] + [beam((side * 1.36, -0.45, 0.08), (side * 1.36, 0.45, 0.08), 0.24, 0.16, "dark_wood", 13 + side, (0, 0, 1), cuts=1) for side in (-1, 1)] + [beam((-1.56, 0, z), (1.56, 0, z), 0.20, 0.20, "dark_wood", 16 + index, cuts=3, rough=0.05) for index, z in enumerate((0.74, 2.76))]
    parts += boards((-1.30, 0.15, 0.84), (2.60, 0, 0), (0, 0, 1.84), 8, 0.05, "wood", 20, 0.02, 0.05, broken=(5,))
    for row, (z, paint, left) in enumerate(((2.05, "bone", 5), (1.12, "gore", 2))):
        parts += [pole([(-1.42, -0.06, z + 0.17), (0, -0.06, z + 0.155), (1.42, -0.06, z + 0.17)], [0.026, 0.026, 0.026], "iron", 6, seed=40 + row)]
        for index in range(7):
            x = -1.12 + index * 0.32 if index < left else 1.12 - (6 - index) * 0.32
            parts.append(remains.skull((x, -0.07, z + 0.12), 0.31, ((index * 5) % 9 - 6, 0, (index * 37) % 23 - 11), (index + row) % 3 != 0, 240, paint, 44 + row * 10 + index))
    parts += [pole([(side * 1.40, 0, 2.74), (side * 1.58, 0, 2.80), (side * 1.69, -0.02, 2.96), (side * 1.68, -0.03, 3.16)], [0.085, 0.070, 0.045, 0.006], "goat_horn", 7, 2, 70 + side) for side in (-1, 1)] + [screaming((0, -0.12, 2.80), 0.40, (0, 0, 0), "dark_wood", 74, 280, 0.7)]
    parts += running([(-0.98, 0.10, 1.02, 0.30), (0.72, 0.10, 1.02, 0.22), (1.06, 0.10, 1.00, 0.34)], 76) + [part for index in range(5) for part in (beam((-1.02 + index * 0.075, 0.115, 1.66), (-1.00 + index * 0.075, 0.115, 1.84), 0.022, 0.012, "gore", 80 + index, cuts=0),)] + [beam((-1.06, 0.108, 1.70), (-0.66, 0.108, 1.81), 0.022, 0.012, "gore", 86, cuts=0)]
    parts += [*remains.parchment((0.98, 0.10, 1.90), FRONT, 0.22, 0.30, 88), *remains.chain([(-1.34, -0.13, 2.60), (-1.30, -0.22, 1.90), (-1.34, -0.14, 1.30)], 0.10, 90), remains.skull((1.38, -0.36, 0.28), 0.25, (-8, 0, 16), True, 230, "old_bone", 94), *remains.candle((-1.38, -0.34, 0.16), 0.14, 0.038, 95), *remains.candle((-1.30, -0.24, 0.16), 0.08, 0.034, 97)]
    return Prop(parts, 1024, mud=0.35, moss=0.05, shade_reach=0.35, stains=(Stain("blood", (0.0, 0.05, 0.95), (1.2, 0.15, 0.25)),))


def trophy_post() -> Prop:
    """A post hung with what the losers wore, and a few pieces of the losers."""
    parts = [pole([(0, 0, 0.0), (0.03, 0.01, 1.40), (0, 0, 2.86)], [0.135, 0.112, 0.092], "bark", 8, 2, 10, 0.07), beam((-1.0, 0, 2.32), (1.0, 0, 2.40), 0.17, 0.16, "dark_wood", 11, cuts=2, rough=0.07), remains.lashing((0.0, 0, 2.36), (1, 0, 0.6), 0.15, 0.12, 12), remains.lashing((0.0, 0, 2.36), (1, 0, -0.6), 0.15, 0.12, 13)]
    parts += [boulder((0.05, 0.05, 0.10), (0.40, 0.34, 0.24), "cave_stone", 14, 110, 4), *rubble([(-0.34, -0.16, 0.10, 0.19), (0.34, -0.22, 0.09, 0.17), (0.0, -0.34, 0.07, 0.14)], 15, "cave_stone")]
    parts += all_moved(scaled(shield(), 1.06), (-0.34, -0.24, 1.52), turned((6, -10, 0))) + [lathe([(0.0, 0.16), (0.09, 0.14), (0.12, 0.09), (0.38, 0.06), (0.44, 0.0), (0.0, -0.01)], "old_bronze", 16, (0.36, -0.20, 1.12), turned((84, 0, 8)), 30, 0.014), screaming((0.385, -0.36, 1.12), 0.28, (0, 0, 8), "old_bronze", 31, 220, 0.7)]
    parts += [part for index, (x, turn, drop) in enumerate(((-0.86, 14, 0.18), (0.84, -16, 0.22))) for part in (*remains.chain([(x, 0, 2.32), (x, 0, 2.32 - drop)], 0.08, 34 + index), *helmet((x, 0.0, 1.90 - 0.04 * index), (6, 6, turn), 1.18, 38 + index))] + [remains.skull((-0.86, 0.01, 1.85), 0.22, (6, 6, 14), True, 180, seed=42)]
    parts += halberd((0.52, 0.20, 0.02), (-0.44, 0.13, 2.86), 44) + sword((0.02, -0.20, 0.42), (0.10, -0.24, 1.60), 50, wide=0.075)
    parts += [remains.skull((0, -0.03, 3.02), 0.40, (-3, 0, 4), True, 380, seed=60), *spikes([((0, 0.04, 2.8), (0.02, 0.06, 3.28))], 0.035, 61), *remains.claw((0.46, -0.08, 2.12), 0.22, (176, 0, 10), 1.0, 62, "dead_skin", 1.0), remains.rope([(0.46, -0.08, 2.40), (0.46, -0.09, 2.10)], 0.016, 3, 64), *remains.ribs((-0.48, 0.02, 2.02), 0.40, (0, 0, 0), 5, 65), remains.rope([(-0.48, 0.02, 2.32), (-0.48, 0.02, 2.16)], 0.016, 3, 67)]
    parts += [*remains.parchment((0.02, -0.12, 0.92), FRONT, 0.19, 0.30, 70), *remains.candle((-0.20, -0.28, 0.17), 0.12, 0.034, 72), remains.rag(((0.62, -0.06, 2.30), (0.76, -0.06, 2.31)), 0.70, "red_cloth", 74, 3, 6, 0.01, ragged=0.7)]
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (-0.34, -0.25, 1.40), (0.2, 0.12, 0.35)), Stain("blood", (0, -0.1, 2.7), (0.2, 0.2, 0.3))))


def lords_box() -> Prop:
    """The lord's box: a covered throne above the sand, red curtains, a rail, and two hands carved on it, both thumbs down."""
    parts = [beam((-1.24 + row * 0.024, 0, 0.20 + row * 0.38), (1.24 - row * 0.024, 0, 0.20 + row * 0.38), 0.385, 2.06 - row * 0.03, "sand_blocks", 10 + row, cuts=2, rough=0.02) for row in range(4)] + [beam((-1.30, 0, 0.09), (1.30, 0, 0.09), 2.16, 0.18, "sandstone", 15, (0, 0, 1), cuts=3, rough=0.03), beam((-1.28, 0, 1.58), (1.28, 0, 1.58), 2.14, 0.15, "sandstone", 16, (0, 0, 1), cuts=3, rough=0.03)]
    parts += [pole([(sx * 1.10, sy * 0.90, 1.62), (sx * 1.10, sy * 0.90, 2.50), (sx * 1.10, sy * 0.90, 3.52)], [0.080, 0.066, 0.072], "old_gold", 8, seed=20 + sx + 2 * sy) for sx in (-1, 1) for sy in (-1, 1)] + [remains.skull((sx * 1.10, -0.93, 2.02), 0.22, (0, 0, 0), False, 170, "old_gold", 26 + sx) for sx in (-1, 1)]
    # The canopy: cloth from its point down to its eaves, and a torn valance.
    top, eave = np.array((0.0, 0.0, 4.36)), 3.50
    corners = [(-1.32, -1.12), (1.32, -1.12), (1.32, 1.12), (-1.32, 1.12)]
    for index, (start, end) in enumerate(zip(corners, corners[1:] + corners[:1])):
        line = np.array([(start[0] + (end[0] - start[0]) * share, start[1] + (end[1] - start[1]) * share, eave) for share in np.linspace(0, 1, 7)], np.float32)
        peak = np.array([top + (point - top) * (0.05, 0.05, 0.0) for point in line], np.float32)
        parts += [cloth_between(peak, line, "red_cloth", 30 + index, 5, 0.10), remains.rag((tuple(line[0]), tuple(line[-1])), 0.34, "red_stripes", 36 + index, 12, 3, 0.0, ragged=0.6, fold=0.03, out=tuple(np.array(((start[0] + end[0]) / 2, (start[1] + end[1]) / 2, 0.0)) / max(abs(start[0] + end[0]) / 2, abs(start[1] + end[1]) / 2)))]
    parts += [remains.skull((0, 0, 4.44), 0.24, (0, 0, 0), False, 190, "old_gold", 42), *[beam((*start, eave), (*end, eave), 0.08, 0.08, "dark_wood", 44 + index, (0, 0, 1), cuts=0) for index, (start, end) in enumerate(zip(corners, corners[1:] + corners[:1]))]]
    parts += [remains.rag(((-1.02, 0.88, 3.46), (1.02, 0.88, 3.46)), 1.80, "red_cloth", 50, 12, 6, 0.04, ragged=0.15, fold=0.08)] + [remains.rag(((side * 1.06, -0.86, 3.46), (side * 0.52, -0.86, 3.46)), 1.72, "red_cloth", 52 + side, 7, 6, 0.05, (side * 0.10, 0, 0), ragged=0.3, fold=0.08) for side in (-1, 1)] + [ring((side * 0.92, -0.88, 2.52), 0.13, 0.022, (0, 0, 0), "rope", 9, 56 + side) for side in (-1, 1)]
    parts += [beam((-1.16, -0.98, 2.14), (1.16, -0.98, 2.14), 0.12, 0.12, "old_gold", 60, cuts=2), *[pole([(x, -0.98, 1.64), (x, -0.98, 1.88), (x, -0.98, 2.12)], [0.050, 0.030, 0.045], "old_gold", 6, seed=62 + index) for index, x in enumerate((-0.84, -0.56, -0.28, 0.0, 0.28, 0.56, 0.84))]]
    # The throne.
    parts += [beam((-0.36, 0.14, 1.88), (0.36, 0.14, 1.88), 0.50, 0.56, "dark_wood", 72, cuts=0), beam((-0.33, 0.10, 2.15), (0.33, 0.10, 2.15), 0.50, 0.10, "wine_cloth", 73, (0, 0, 1), cuts=0), panel([(-0.38, 0.0), (0.38, 0.0), (0.40, 1.05), (0.24, 1.40), (0.0, 1.56), (-0.24, 1.40), (-0.40, 1.05)], 0.09, "dark_wood", (0, 0.46, 1.66), facing(FRONT), 74, 0.01), *[beam((side * 0.38, -0.12, 2.36), (side * 0.38, 0.44, 2.36), 0.10, 0.09, "dark_wood", 76 + side, (0, 0, 1), cuts=0) for side in (-1, 1)], *[remains.skull((side * 0.38, -0.15, 2.42), 0.17, (0, 0, 0), False, 130, "old_gold", 79 + side) for side in (-1, 1)], *all_moved(horned((0, 0, 0), 0.36, 82), (0, 0.38, 3.12)), *[beast_paw((side * 0.30, -0.12, 1.66), 0, 0.16, 86 + side, "old_gold", 80) for side in (-1, 1)]]
    # Both thumbs down.
    for side in (-1, 1):
        fist = [slab((0, 0, 0), (0.18, 0.09, 0.12), CLAY, "marble", rounding=0.05), *[limb([(-0.11 + index * 0.075, -0.075, 0.08), (-0.11 + index * 0.075, -0.115, -0.01), (-0.11 + index * 0.075, -0.080, -0.09)], [0.036, 0.040, 0.034], CLAY, "marble", melt=0.012) for index in range(4)], limb([(side * 0.13, -0.05, -0.05), (side * 0.16, -0.07, -0.18), (side * 0.155, -0.07, -0.33)], [0.055, 0.050, 0.034], CLAY, "marble", melt=0.03), limb([(-side * 0.16, 0, 0.02), (-side * 0.34, 0.01, 0.10)], [0.085, 0.080], CLAY, "marble", melt=0.03)]
        parts.append(sculpted(fist, 0.026, 420, (side * 0.52, -1.02, 0.98), seed=90 + side))
    parts += [screaming((0, -1.05, 1.02), 0.46, (0, 0, 0), "marble", 94, 300, 0.9), *candlestick((-0.72, -0.62, 1.66), 0.55, 96, "old_gold"), *candlestick((0.72, -0.62, 1.66), 0.55, 102, "old_gold"), remains.skull((0.96, -1.02, 0.31), 0.25, (-8, 0, 12), True, 230, seed=108), *remains.candle((-0.98, -1.04, 0.18), 0.12, 0.034, 109)] + running([(0.0, -1.10, 0.82, 0.40), (0.62, -1.09, 0.62, 0.24)], 112)
    return Prop(parts, 2048, mud=0.4, moss=0.2, shade_reach=0.45, stains=(Stain("blood", (0, -1.0, 0.6), (0.5, 0.2, 0.35)),))


SHAPES = {
    "grim_arena_gate": arena_gate,
    "grim_champion_statue": champion_statue,
    "grim_death_gong": death_gong,
    "grim_lords_box": lords_box,
    "grim_skull_abacus": skull_abacus,
    "grim_skull_stand": skull_stand,
    "grim_trophy_post": trophy_post,
}
