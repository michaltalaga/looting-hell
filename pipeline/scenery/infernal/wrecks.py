"""The graveyard of ships: every vessel that ever set out for Hell by mistake, and some of those that meant to."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, sheet, turned
from sculpted import sculpted
from timber import band, beam, boards, lid, staves
from woods import face_of

from infernal.boats import frame, gunwale, hull, oar
from infernal.bits import CLAY, bones, boulder, drift, put, ring, rubble, skeleton

RIBS = ((-2.0, 0.55, 1.50), (-1.35, 0.84, 1.90), (-0.7, 1.02, 1.35), (-0.05, 1.12, 2.10), (0.6, 1.14, 1.70), (1.25, 0.98, 1.95), (1.80, 0.70, 1.30))


def weeds(places: list[tuple[tuple[float, float, float], float]], seed: int, out: tuple[float, float, float] = (0, -1, 0)) -> list[Part]:
    """Sea weed hung over something: the middle of each bunch's top and how far down it hangs."""
    return [remains.rag(((x - 0.10, y, z), (x + 0.10, y, z + 0.02)), drop, "weed", seed + index, 4, 4, 0.02, ragged=0.6, out=out) for index, ((x, y, z), drop) in enumerate(places)]


def wreck_ribs() -> Prop:
    """The ribs and keel of a ship on the shore, planks still on its lower half, its crew below."""
    stations = [(-2.52, 0.10, 0.22, 0.95), (-2.0, 0.56, 0.17, 1.45), (-1.35, 0.85, 0.15, 1.50), (-0.7, 1.03, 0.15, 1.50), (-0.05, 1.13, 0.15, 1.50), (0.6, 1.15, 0.15, 1.50), (1.25, 0.99, 0.16, 1.55), (1.80, 0.71, 0.20, 1.60), (2.35, 0.08, 0.60, 1.70)]
    parts = [beam((-2.55, 0, 0.16), (2.05, 0, 0.17), 0.24, 0.26, "marsh_wood", 10, cuts=3, rough=0.10), pole([(1.95, 0, 0.18), (2.40, 0, 0.62), (2.66, 0, 1.30), (2.78, 0, 2.02)], [0.15, 0.13, 0.11, 0.08], "marsh_wood", 6, 1, 11, 0.10), pole([(-2.50, 0, 0.18), (-2.70, 0, 0.90), (-2.78, 0, 1.52)], [0.14, 0.12, 0.09], "marsh_wood", 6, 1, 12, 0.12)]
    for index, (x, wide, top) in enumerate(RIBS):
        parts += frame(x, wide, 0.15, top, 0.075, "marsh_wood", 14 + index * 3, (1,), 0.98) + frame(x, wide, 0.15, top, 0.075, "marsh_wood", 15 + index * 3, (-1,), (0.62, 0.95, 0.80, 0.70, 0.95, 0.60, 0.88)[index])
    parts += hull(stations, 6, "marsh_wood", 40, 0.045, lost=((-1, 3), (-1, 5), (1, 5)), ends={(-1, 4): (2, 6), (-1, 2): (0, 7), (1, 4): (1, 6), (1, 3): (0, 8)})
    parts += [drift([(-0.1, 0, 2.2, 0.80, 0.26), (-1.3, -0.35, 1.0, 0.72, 0.24), (1.2, 0.30, 1.1, 0.75, 0.22)], "mud", 60, 220, 0.14)]
    parts += weeds([((0.62, -1.12, 1.15), 0.70), ((-1.36, -0.86, 1.25), 0.80), ((1.24, 0.98, 1.6), 0.9)], 62) + [remains.skull((-0.62, -0.36, 0.40), 0.27, (-14, 10, -24), True, 250, seed=66), *remains.ribs((-0.20, -0.20, 0.36), 0.44, (-70, 0, 60), 5, 67), *bones([((0.30, -0.42, 0.34), (0.70, -0.30, 0.34))], 0.022, 68)]
    parts += [remains.rope([(2.70, 0, 1.70), (2.40, -0.46, 0.80), (2.05, -0.72, 0.30), (1.60, -0.95, 0.06)], 0.022, 3, 70), *remains.chain([(-2.72, 0, 1.2), (-2.60, -0.30, 0.70), (-2.30, -0.55, 0.06)], 0.13, 71)]
    parts += all_moved(staves([(0.20, 0.0), (0.25, 0.32), (0.20, 0.62)], 9, 0.025, "marsh_wood", 80, lost=(2,)) + [band(0.232, (0, 0, high), 0.05, 0.01, sides=9, seed=81) for high in (0.14, 0.48)], (0.95, -0.20, 0.46), turned((78, 0, 34)))
    return Prop(parts, 1024, mud=0.7, moss=0.55, shade_reach=0.5)


def fallen_mast() -> Prop:
    """A mast come down with its crow's nest and a torn black sail, the lookout still at his post."""
    parts = [pole([(-2.45, 0.32, 0.30), (-0.6, 0.18, 0.44), (0.8, 0.02, 0.54), (2.05, -0.10, 0.64)], [0.165, 0.150, 0.130, 0.105], "wood", 9, 2, 10, 0.06), pole([(-0.52, -1.18, 0.88), (-0.38, 0.12, 0.70), (-0.25, 1.42, 0.36)], [0.055, 0.085, 0.055], "dark_wood", 7, 2, 11, 0.08), remains.lashing((-0.38, 0.14, 0.60), (0.4, 0.9, -0.1), 0.17, 0.20, 12, 8)]
    parts += [band(0.158, (x, y, z), 0.09, 0.012, turned((0, 86, -5)), 9, 13 + index) for index, (x, y, z) in enumerate(((-1.9, 0.29, 0.335), (0.35, 0.08, 0.50)))]
    # The nest, a barrel thrown on its side.
    nest = staves([(0.36, 0.0), (0.45, 0.30), (0.52, 0.62)], 12, 0.028, "wood", 20, lost=(4,), broken=(9,)) + [band(0.43, (0, 0, 0.18), 0.06, 0.012, sides=12, seed=33), band(0.51, (0, 0, 0.52), 0.06, 0.012, sides=12, seed=34)] + lid((0, 0, 0.02), 0.36, 0.03, 4, seed=35)
    parts += all_moved(nest, (1.42, -0.05, 0.60), turned((0, 86, -5)))
    parts += [remains.skull((1.98, -0.10, 0.58), 0.25, (-8, 0, 62), True, 240, seed=40), *remains.claw((2.00, -0.34, 0.30), 0.20, (-80, 0, 40), 1.2, 41)]
    parts += sail()
    parts += [remains.rope([(0.76, side * 1.05, 0.04), (0.40, side * 0.70, 0.20), (-0.25, side * 0.30, 0.68)], 0.018, 2, 60 + side) for side in (-1, 1)] + [remains.rope([(-0.50, -1.16, 0.88), (0.20, -0.95, 0.30), (0.90, -0.80, 0.03), (1.30, -0.95, 0.03)], 0.018, 3, 64)]
    parts += [boulder((0.60, 0.20, 0.18), (0.42, 0.38, 0.32), "rock", 66, 130, 4), boulder((-1.95, 0.55, 0.12), (0.32, 0.28, 0.24), "rock", 67, 100, 4), *rubble([(0.95, 0.62, 0.08, 0.16)], 68)]
    parts += [lathe([(0.075, -0.05), (0.095, 0.0), (0.075, 0.05)], "dark_wood", 8, (-0.44, -0.62, 0.72), turned((90, 0, 14)), 70), remains.rope([(-0.44, -0.62, 0.70), (-0.46, -0.66, 0.36)], 0.012, 1, 71)]
    return Prop(parts, 1024, mud=0.4, moss=0.35, shade_reach=0.4)


def sail() -> list[Part]:
    """Black sailcloth fallen over the mast in folds, a skull sewn on it, torn."""
    rows, columns = 9, 11
    own = np.stack(np.meshgrid(np.linspace(-1.02, 1.02, rows), np.linspace(-1.18, 1.18, columns), indexing="ij"), -1).astype(np.float32)
    rng = np.random.default_rng(50)
    surface = np.zeros((rows, columns, 3), np.float32)
    for row, column in np.ndindex(rows, columns):
        y, x = own[row, column]
        over_mast = 0.52 * np.exp(-((y - 0.50) / 0.42) ** 2)
        over_yard = 0.40 * np.exp(-((x - 0.95) / 0.30) ** 2)
        folds = 0.075 * np.sin(x * 7.5 + 1.8 * y) + 0.05 * np.sin(x * 3.1 - y * 4)
        surface[row, column] = (-1.40 + x + 0.10 * y, -0.30 + y * 0.92 + 0.06 * np.sin(x * 5), max(0.03, 0.10 + over_mast + over_yard + folds) * (0.35 if row in (0,) else 1.0) + rng.uniform(0, 0.02))
    flat = np.concatenate([own, np.zeros((rows, columns, 1), np.float32)], -1)
    kept = np.ones((rows - 1, columns - 1), bool)
    for row, column in ((0, 0), (0, 3), (1, 3), (0, 7), (3, 8), (4, 8), (7, 1), (0, 9), (1, 9)):
        kept[row, column] = False
    cloth = sheet(surface, flat, "black_cloth", 50, kept=kept)
    # The skull that was sewn on it lies on its slope.
    patch = [ball((0, 0, 0.06), (0.20, 0.012, 0.18), CLAY, "bandage"), slab((0, 0, -0.15), (0.10, 0.012, 0.08), CLAY, "bandage", rounding=0.01, melt=0.02), *[ball((side * 0.08, 0, 0.04), (0.05, 0.03, 0.055), CLAY, "hollow", cut=True) for side in (-1, 1)], ball((0, 0, -0.06), (0.02, 0.03, 0.035), CLAY, "hollow", cut=True)]
    return [cloth, sculpted(patch, 0.018, 150, (-1.36, -0.62, 0.30), turned((-60, 0, 8)), 1.25, 52)]


def great_anchor() -> Prop:
    """An anchor taller than two men, standing where it hit the ground, somebody still chained to it."""
    shank = [limb([(0.10, 0, 0.25), (-0.06, 0.05, 1.5), (-0.27, 0.10, 3.02)], [0.18, 0.145, 0.125], CLAY, "iron"), ball((-0.28, 0.10, 3.06), (0.17, 0.12, 0.17), CLAY, "iron", melt=0.05)]
    shank += [limb([(-1.56, 0, 1.28), (-1.20, 0, 0.62), (-0.52, 0, 0.24), (0.10, 0, 0.14), (0.72, 0, 0.32), (1.30, 0, 0.78), (1.55, 0, 1.44)], [0.07, 0.115, 0.15, 0.185, 0.15, 0.115, 0.07], CLAY, "iron", melt=0.08)]
    shank += [slab((side * 1.36, 0, 1.06 + 0.10 * (side > 0)), (0.05, 0.24, 0.27), CLAY, "iron", turned((0, side * 24, 0)), 0.03, melt=0.05) for side in (-1, 1)]
    parts = [sculpted(shank, 0.062, 700, seed=10)]
    parts += [beam((-1.08, 0.09, 2.50), (0.70, 0.11, 2.74), 0.24, 0.24, "marsh_wood", 11, cuts=2, rough=0.08)] + [band(0.158, (x, 0.10, z), 0.08, 0.014, turned((0, 82, 0)), 4, 12 + index) for index, (x, z) in enumerate(((-0.72, 2.55), (0.34, 2.69)))]
    parts += [ring((-0.32, 0.10, 3.36), 0.27, 0.050, (90, 0, 8), seed=14, sides=14, around=6), *remains.chain([(-0.32, 0.06, 3.10), (-0.72, -0.50, 2.50), (-0.98, -0.72, 1.62), (-0.80, -0.90, 0.66), (-0.30, -0.82, 0.16), (0.40, -0.76, 0.12)], 0.24, 15)]
    parts += [drift([(0, 0.05, 1.15, 0.72, 0.42), (-0.8, -0.2, 0.60, 0.50, 0.26), (0.85, 0.15, 0.58, 0.50, 0.28)], "sand", 40, 220, 0.12), *rubble([(1.05, -0.45, 0.10, 0.18), (-1.12, 0.35, 0.10, 0.17)], 41)]
    parts += weeds([((-0.98, -0.10, 0.80), 0.55), ((0.66, -0.16, 0.42), 0.36), ((0.98, -0.12, 0.68), 0.52), ((-0.80, -0.04, 2.48), 0.75), ((0.42, -0.03, 2.60), 0.55)], 44)
    parts += skeleton((0.10, -0.42, 0.42), (-0.02, -0.24, 1.02), ((-0.52, -0.60, 1.02), (0.36, -0.66, 0.50)), ((-0.16, -0.84, 0.10), (0.42, -0.82, 0.10)), 50, (20, 14, 10), paint="old_bone")
    parts += [sculpted([ball((0, 0, 0), (0.085, 0.085, 0.045), CLAY, "old_bone"), ball((0, 0, 0.05), (0.03, 0.03, 0.03), CLAY, "hollow", cut=True)], 0.022, 40, (x, y, z), turned(turn), seed=80 + index) for index, (x, y, z, turn) in enumerate(((0.20, -0.14, 0.72, (80, 0, 0)), (-0.08, -0.12, 1.30, (84, 0, 10)), (0.02, -0.10, 1.48, (84, 0, 0)), (-0.70, -0.13, 0.40, (70, 0, 0))))]
    return Prop(parts, 1024, mud=0.5, moss=0.35, shade_reach=0.4)


def siren_prow() -> Prop:
    """A ship's prow broken off and stood on end, its painted siren still singing over the fighters."""
    stations = [(0.02, 0.92, 1.34, 1.10), (0.62, 0.82, 1.18, 0.98), (1.25, 0.64, 0.96, 0.80), (1.85, 0.42, 0.72, 0.56), (2.40, 0.16, 0.50, 0.30)]
    parts = []
    # Planks run round it from its stem to where it broke, a row for each half metre up.
    for row, (low, high) in enumerate(zip(np.linspace(0.02, 2.35, 9)[:-1], np.linspace(0.02, 2.35, 9)[1:])):
        middle = (low + high) / 2
        wide, back = np.interp(middle, [each[0] for each in stations], [each[1] for each in stations]), np.interp(middle, [each[0] for each in stations], [each[2] for each in stations])
        stem = -0.62 + 0.30 * middle
        for side in (-1, 1):
            line = [(side * 0.05, stem, middle), (side * wide * 0.72, stem + 0.42 * back + 0.15, middle), (side * wide, stem + back * 1.15 - (0.12 * (row % 3)), middle)]
            for part, (start, end) in enumerate(zip(line, line[1:])):
                out = (side * (end[1] - start[1]), -side * (end[0] - start[0]), 0.0)
                parts.append(beam(start, end, (high - low) * 0.98, 0.06, "marsh_wood" if row % 2 else "dark_wood", 10 + row * 4 + part * 2 + side, out, cuts=0, ends=("sawn", "broken" if part else "sawn")))
    parts += [pole([(0, -0.72, 0.0), (0, -0.40, 1.1), (0, 0.08, 2.45)], [0.115, 0.105, 0.080], "dark_wood", 6, 1, 90, 0.08), pole([(0, 0.52, 2.05), (0, 0.04, 2.80), (0, -0.50, 3.60)], [0.115, 0.095, 0.050], "wood", 8, 1, 91, 0.06), pole([(-0.62, 0.46, 1.95), (0, 0.10, 2.12), (0.62, 0.46, 1.95)], [0.05, 0.05, 0.05], "dark_wood", 5, seed=92)]
    parts += [remains.rope([(0, -0.30, 3.34), (0.24, -0.02, 2.40), (0.55, 0.42, 1.80)], 0.018, 2, 93), remains.rope([(0, -0.38, 3.42), (-0.06, -0.52, 2.95), (-0.05, -0.50, 2.90)], 0.018, 1, 94), remains.rag(((-0.02, -0.12, 3.00), (0.02, -0.42, 3.42)), 0.52, "black_cloth", 95, 5, 4, 0.04, (0.25, 0, 0), out=(1, 0, 0))]
    parts += [siren()]
    parts += [boulder((0, 0.35, 0.16), (1.15, 0.85, 0.32), "rock", 100, 220, 6), *rubble([(-1.15, -0.45, 0.12, 0.24), (1.05, -0.60, 0.12, 0.23), (0.45, -0.95, 0.09, 0.17), (-0.50, -0.98, 0.09, 0.16), (-1.20, 0.55, 0.12, 0.22), (1.22, 0.50, 0.13, 0.24), (0.30, 1.22, 0.11, 0.20)], 101)]
    parts += [remains.skull((x, y, z), 0.24, (-16, 6, turn), True, 220, seed=110 + index) for index, (x, y, z, turn) in enumerate(((0.62, -0.72, 0.42, 14), (-0.66, -0.64, 0.42, -18)))] + weeds([((-0.60, -0.42, 0.95), 0.6), ((0.70, -0.15, 1.25), 0.7)], 114)
    return Prop(parts, 1024, mud=0.45, moss=0.4, shade_reach=0.5, stains=(Stain("blood", (0, -1.10, 2.35), (0.16, 0.2, 0.35)),))


def siren() -> Part:
    """The figurehead: a woman of peeling painted wood to her hips, scales below, her mouth open as wide as it goes."""
    skin, tail, hair = "painted_skin", "scales", "old_gold"
    forms = [limb([(0, -0.62, 1.92), (0, -0.72, 2.12), (0, -0.80, 2.36)], [(0.165, 0.12), (0.150, 0.11), (0.20, 0.115)], CLAY, tail), ball((0, -0.86, 2.30), (0.165, 0.085, 0.085), CLAY, tail, melt=0.04), limb([(0, -0.80, 2.42), (0, -0.88, 2.58)], [0.070, 0.058], CLAY, skin, melt=0.05)]
    forms += [limb([(0, -0.62, 1.95), (0, -0.66, 1.62), (0, -0.72, 1.15), (0, -0.92, 0.80), (0, -1.12, 0.74)], [(0.185, 0.14), (0.205, 0.155), (0.135, 0.12), (0.080, 0.080), (0.045, 0.035)], CLAY, tail, melt=0.03), slab((-0.14, -1.14, 0.76), (0.17, 0.09, 0.018), CLAY, tail, turned((-20, -14, 24)), 0.015, melt=0.03), slab((0.14, -1.14, 0.76), (0.17, 0.09, 0.018), CLAY, tail, turned((-20, 14, -24)), 0.015, melt=0.03)]
    forms += put(face_of(skin), (0, -0.955, 2.74), 0.36, (-6, 0, 0)) + [ball((0, -0.86, 2.80), (0.16, 0.13, 0.17), CLAY, hair, melt=0.02), *[limb([(side * 0.12, -0.92, 2.86), (side * 0.19, -0.80, 2.62), (side * 0.20, -0.66, 2.32), (side * 0.24, -0.60, 2.05)], [0.055, 0.070, 0.060, 0.020], CLAY, hair, melt=0.02) for side in (-1, 1)]]
    forms += [limb([(side * 0.18, -0.80, 2.42), (side * 0.38, -0.66, 2.24), (side * 0.52, -0.42, 2.06), (side * 0.60, -0.22, 1.96)], [0.062, 0.050, 0.042, 0.034], CLAY, skin, melt=0.03) for side in (-1, 1)]
    return sculpted(forms, 0.030, 1300, seed=96)


def dead_helm() -> Prop:
    """A ship's wheel on a scrap of deck; the helmsman's hands haven't let go."""
    tilt = turned((0, 4, 6))
    parts = all_moved(boards((-0.96, -0.78, 0.20), (0, 1.56, 0), (1.92, 0, 0), 6, 0.08, "wood", 10, 0.09, 0.05, broken=(0, 4)) + [beam((x, -0.70, 0.11), (x, 0.70, 0.11), 0.14, 0.13, "marsh_wood", 18 + index, (0, 0, 1), cuts=1) for index, x in enumerate((-0.62, 0.62))], (0, 0, 0), tilt)
    parts += [beam((0, 0.30, 0.20), (0, 0.28, 1.62), 0.40, 0.34, "dark_wood", 21, cuts=1, narrow=0.62, rough=0.05), beam((-0.30, 0.30, 0.26), (0.30, 0.30, 0.26), 0.16, 0.46, "wood", 22, cuts=1), pole([(0, 0.46, 1.45), (0, -0.16, 1.45)], [0.060, 0.060], "iron", 8, seed=23)]
    middle = np.array((0, -0.06, 1.45))

    def on(reach: float, turn: float) -> tuple[float, float, float]:
        x, y, z = (float(each) for each in middle + reach * np.array((np.cos(turn), 0, np.sin(turn))))
        return x, y, z

    for index, turn in enumerate(np.radians(np.arange(12, 372, 45))):
        parts += [pole([on(0.10, turn), on(0.40, turn), on(0.66, turn)], [0.034, 0.026, 0.034], "wood", 6, seed=30 + index), pole([on(0.72, turn), on(0.80, turn), on(0.92, turn), on(0.97, turn)], [0.022, 0.034, 0.030, 0.014], "old_bronze" if index % 3 == 0 else "wood", 6, seed=40 + index)]
    rim = [on(0.68, turn) for turn in np.linspace(0, 2 * np.pi, 25)]
    parts += [pole(rim, [0.058] * 25, "wood", 6, seed=50, rough=0.03, ends=(False, False)), pole([on(0.62, turn) for turn in np.linspace(0, 2 * np.pi, 25)], [0.018] * 25, "old_bronze", 4, seed=51, ends=(False, False)), lathe([(0.17, 0.0), (0.15, 0.09), (0.08, 0.14), (0.0, 0.15)], "old_bronze", 12, (0, -0.10, 1.45), turned((90, 0, 0)), 52)]
    for side in (-1, 1):
        hold = np.array(on(0.70, np.radians(90 - side * 62)))
        parts += remains.claw(tuple(hold + (0, -0.05, -0.10)), 0.22, (side * 4 - 8, side * -8, 0), 0.4, 54 + side, "bone", 1.5) + bones([(tuple(hold + (0, -0.06, -0.12)), tuple(hold + (side * 0.17, -0.20, -0.40)))], 0.020, 58 + side)
        parts += remains.chain([tuple(hold + (0, -0.03, -0.06)), tuple(hold + (-side * 0.06, 0.0, -0.32))], 0.075, 60 + side)
    parts += [remains.skull((0.56, -0.54, 0.38), 0.29, (-10, 4, 24), True, 300, seed=66), sculpted([ball((0, 0, 0.0), (0.24, 0.23, 0.030), CLAY, "black_cloth"), ball((0, 0, 0.04), (0.135, 0.13, 0.11), CLAY, "black_cloth", melt=0.03), limb([(0.20, 0.05, 0.02), (0.05, 0.21, 0.09), (-0.16, 0.16, 0.03)], [0.03, 0.035, 0.03], CLAY, "black_cloth", melt=0.03)], 0.026, 160, (0.57, -0.51, 0.52), turned((-8, 6, 24)), seed=67)]
    parts += [*remains.ribs((-0.52, -0.52, 0.32), 0.42, (-78, 0, -40), 5, 68, "old_bone"), remains.rope([(-0.10, 0.50, 0.28), (-0.50, 0.58, 0.30), (-0.70, 0.36, 0.33), (-0.46, 0.24, 0.31), (-0.28, 0.44, 0.31), (-0.52, 0.56, 0.33)], 0.020, 3, 69), *remains.parchment((0, 0.10, 0.92), (0, -1, 0), 0.20, 0.30, 70)]
    return Prop(parts, 1024, mud=0.35, moss=0.4, shade_reach=0.4)


def last_rowboat() -> Prop:
    """A rowing boat run aground, its one passenger a skeleton that rowed all the way."""
    stations = [(-1.55, 0.30, 0.10, 0.80), (-0.95, 0.56, 0.05, 0.68), (0.0, 0.67, 0.03, 0.62), (0.9, 0.50, 0.05, 0.70), (1.35, 0.26, 0.12, 0.80), (1.62, 0.04, 0.24, 0.92)]
    parts = hull(stations, 5, "marsh_wood", 10, 0.030, full=0.62) + gunwale(stations, 0.036, "wood", 30) + [panel([(-0.28, 0.0), (0.28, 0.0), (0.33, 0.62), (-0.33, 0.62)], 0.05, "dark_wood", (-1.56, 0, 0.16), turned((0, 0, -90)) @ turned((90, 0, 0)), 32)]
    for index, x in enumerate((-1.0, -0.2, 0.65)):
        wide, top = np.interp(x, [each[0] for each in stations], [each[1] for each in stations]), np.interp(x, [each[0] for each in stations], [each[3] for each in stations])
        parts += frame(x, wide * 0.95, 0.07, top - 0.02, 0.026, "dark_wood", 34 + index * 3, full=0.62)
    parts += [beam((x, -wide, 0.47), (x, wide, 0.47), 0.27, 0.05, "wood", 44 + index, (0, 0, 1), cuts=1) for index, (x, wide) in enumerate(((-0.52, 0.58), (0.48, 0.55)))] + [pole([(1.62, 0, 0.22), (1.66, 0, 1.02)], [0.050, 0.038], "dark_wood", 6, seed=47)]
    # He faces the stern, as rowers do.
    rower = skeleton((0, 0.06, 0.62), (0, -0.10, 1.14), ((-0.46, -0.50, 0.86), (0.46, -0.50, 0.86)), ((-0.13, -0.72, 0.20), (0.13, -0.72, 0.20)), 50, (14, 0, 0))
    parts += all_moved(rower, (-0.50, 0, 0), turned((0, 0, 90)))
    for side in (-1, 1):
        parts += oar((0.10 + 0.02 * side, side * 1.90, 0.10), (-0.02, side * 0.36, 0.92), 90 + side * 3) + [pole([(0.05, side * 0.66, 0.60), (0.05, side * 0.67, 0.80)], [0.018, 0.016], "iron", 4, seed=95 + side)]
    parts += [remains.rag(((-0.66, -0.20, 1.08), (-0.62, 0.20, 1.08)), 0.50, "black_cloth", 100, 5, 4, 0.03, (-0.08, 0, 0), out=(-1, 0, 0)), *remains.chain([(1.66, 0, 0.90), (1.62, -0.24, 0.50), (1.50, -0.44, 0.08)], 0.10, 101), *remains.candle((0.48, 0.18, 0.50), 0.10, 0.034, 104), remains.skull((0.94, 0.04, 0.24), 0.23, (-20, 0, 100), False, 200, "old_bone", 105)]
    return Prop(parts, 1024, mud=0.45, moss=0.4, shade_reach=0.35)


def crab(at: tuple[float, float, float], seed: int) -> list[Part]:
    """A crab as large as a dog, somebody's hand in its claw."""
    forms = [ball((0, 0, 0), (0.30, 0.21, 0.125), CLAY, "crab"), *[limb([(side * 0.20, -0.14, 0.02), (side * 0.40, -0.26, 0.12), (side * 0.46, -0.32, 0.24)], [0.055, 0.050, 0.055], CLAY, "crab", melt=0.02) for side in (-1, 1)]]
    forms += [limb([(side * 0.46, -0.32, 0.24), (side * (0.46 + 0.10 * out), -0.36, 0.34), (side * (0.46 + 0.05 * out), -0.38, 0.47)], [0.070, 0.062, 0.012], CLAY, "crab", melt=0.02) for side in (-1, 1) for out in (-1, 1)]
    forms += [limb([(side * 0.09, -0.18, 0.06), (side * 0.10, -0.21, 0.17)], [0.018, 0.026], CLAY, "crab", melt=0.01) for side in (-1, 1)]
    forms += [ball((x, y, 0.105 - 0.2 * abs(x)), (0.030, 0.030, 0.028), CLAY, "bone", melt=0.01) for x, y in ((-0.12, 0.05), (0.02, 0.10), (0.14, 0.02), (0.0, -0.06))]
    made = [sculpted(forms, 0.026, 620, at, seed=seed)]
    x, y, z = at
    return made + [pole([(x + side * 0.22, y + dy, z - 0.02), (x + side * 0.42, y + dy * 1.6, z + 0.07), (x + side * 0.56, y + dy * 2.2, z - 0.24)], [0.030, 0.026, 0.008], "crab", 5, seed=seed + 2 + index) for index, (side, dy) in enumerate((side, dy) for side in (-1, 1) for dy in (-0.05, 0.05, 0.14))]


def barnacled_rock() -> Prop:
    """A black sea rock crusted with barnacles and weed, a crab holding somebody's hand on top."""
    stone = [ball((0, 0.10, 0.62), (0.98, 0.80, 0.95), CLAY, "basalt"), slab((-0.25, 0.10, 0.70), (0.62, 0.60, 0.86), CLAY, "basalt", turned((8, 12, 24)), 0.14, melt=0.10), slab((0.30, 0.15, 1.15), (0.46, 0.44, 0.50), CLAY, "basalt", turned((-10, -14, 14)), 0.12, melt=0.10), ball((1.05, -0.15, 0.34), (0.58, 0.52, 0.52), CLAY, "basalt", melt=0.10), slab((0.0, 0.05, 1.60), (0.38, 0.34, 0.16), CLAY, "basalt", turned((4, 6, 40)), 0.08, melt=0.12)]
    parts = [sculpted(stone, 0.085, 620, seed=10)]
    rng = np.random.default_rng(17)
    for index in range(26):
        a, z = rng.uniform(-3.0, -0.05), rng.uniform(0.18, 1.25)
        reach = np.sqrt(max(1 - ((z - 0.62) / 1.0) ** 2, 0.1))
        out = np.array((np.cos(a), np.sin(a)))
        at = (0.98 * reach * out[0], 0.10 + 0.82 * reach * out[1], z)
        size = rng.uniform(0.7, 1.25)
        parts.append(lathe([(0.105 * size, -0.04), (0.085 * size, 0.05 * size), (0.045 * size, 0.12 * size), (0.028 * size, 0.06 * size), (0.0, 0.05 * size)], "lime" if index % 3 else "old_bone", 7, at, turned((0, 0, float(np.degrees(a)) + 90)) @ turned((78, 0, 0)), 20 + index, 0.16))
    parts += weeds([((-0.62, -0.62, 1.30), 0.95), ((-0.28, -0.76, 1.22), 1.05), ((0.28, -0.70, 1.20), 0.85), ((0.74, -0.62, 0.86), 0.70), ((1.20, -0.66, 0.62), 0.50)], 50)
    parts += crab((0.05, 0.0, 1.94), 60) + remains.claw((0.52, -0.34, 2.38), 0.24, (0, -10, 0), 0.7, 70, "dead_skin", 0.9)
    parts += [remains.skull((1.18, -0.40, 0.90), 0.26, (-14, 10, 20), True, 240, seed=74), *bones([((-0.40, -0.84, 0.05), (0.02, -0.94, 0.05))], 0.024, 75), *remains.chain([(0.52, 0.0, 1.40), (0.82, -0.42, 1.05), (1.02, -0.62, 0.40)], 0.12, 76)]
    return Prop(parts, 1024, mud=0.35, moss=0.45, shade_reach=0.5)


GUN = [(0.0, -0.10), (0.045, -0.08), (0.055, -0.02), (0.15, 0.02), (0.265, 0.06), (0.285, 0.14), (0.255, 0.18), (0.245, 0.62), (0.265, 0.66), (0.235, 0.72), (0.205, 1.16), (0.225, 1.20), (0.195, 1.26), (0.175, 1.70), (0.235, 1.80), (0.225, 1.90), (0.130, 1.905), (0.115, 1.60), (0.0, 1.58)]


def deck_gun() -> Prop:
    """A ship's gun still on its deck planks, its mouth a beast's, a gull's skeleton on the barrel."""
    parts = all_moved(boards((-0.99, -1.00, 0.10), (1.98, 0, 0), (0, 2.22, 0), 7, 0.08, "wood", 10, 0.09, 0.05, broken=(1, 5)), (0, 0, 0), turned((0, 0, 4))) + [beam((-0.95, y, 0.05), (0.95, y, 0.05), 0.14, 0.09, "marsh_wood", 20 + index, (0, 0, 1), cuts=1) for index, y in enumerate((-0.55, 0.85))]
    cheek = [(-0.52, 0.0), (0.72, 0.0), (0.72, 0.20), (0.50, 0.30), (0.26, 0.40), (0.02, 0.52), (-0.42, 0.56), (-0.52, 0.42)]
    parts += [panel(cheek, 0.13, "red_boards", (side * 0.31, 0.25, 0.32), turned((0, 0, 90)) @ turned((90, 0, 0)), 24 + side) for side in (-1, 1)]
    parts += [beam((-0.26, y, 0.40), (0.26, y, 0.40), 0.16, 0.12, "dark_wood", 28 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.10, 0.35, 0.80))] + [pole([(-0.60, y, 0.34), (0.60, y, 0.34)], [0.050, 0.050], "iron", 6, seed=32 + index) for index, y in enumerate((-0.12, 0.76))]
    parts += [lathe([(0.0, -0.06), (0.19, -0.06), (0.20, 0.0), (0.19, 0.06), (0.0, 0.06)], "dark_wood", 12, (side * 0.48, y, 0.34), turned((0, 90, 0)), 34 + side + int(y * 10), 0.02) for side in (-1, 1) for y in (-0.12, 0.76)]
    parts += [lathe(GUN, "old_bronze", 14, (0, 0.98, 0.84), turned((85, 0, 0)), 40), pole([(-0.40, 0.18, 0.90), (0.40, 0.18, 0.90)], [0.060, 0.060], "old_bronze", 7, seed=41)] + [ring((0, 0.05, 1.10), 0.075, 0.018, (90, 0, 90), "old_bronze", seed=42)]
    parts += [ball_shot((x, y, z), 44 + index) for index, (x, y, z) in enumerate(((0.72, -0.62, 0.27), (0.97, -0.66, 0.27), (0.83, -0.42, 0.27), (0.84, -0.57, 0.47)))]
    parts += [remains.rope([(-0.34, 0.95, 0.62), (-0.68, 1.05, 0.22), (-0.86, 0.60, 0.20), (-0.62, 0.30, 0.20), (-0.80, -0.10, 0.20)], 0.024, 3, 50), pole([(-0.74, -0.86, 0.18), (-0.70, 0.52, 0.22)], [0.018, 0.018], "wood", 5, seed=51), lathe([(0.065, 0.0), (0.075, 0.08), (0.065, 0.16), (0.0, 0.17)], "hide", 8, (-0.735, -0.88, 0.18), turned((88, 0, 0)), 52)]
    parts += gull((0, -0.10, 1.16)) + [remains.skull((-0.48, -0.66, 0.29), 0.24, (-16, 8, -20), True, 230, seed=66), *remains.claw((-0.20, 0.98, 0.60), 0.20, (10, 0, 170), 1.0, 67)]
    return Prop(parts, 1024, mud=0.3, moss=0.35, shade_reach=0.4, stains=(Stain("soot", (0, -0.95, 0.96), (0.28, 0.22, 0.28)), Stain("soot", (0, 0.72, 1.12), (0.12, 0.16, 0.10))))


def ball_shot(at: tuple[float, float, float], seed: int) -> Part:
    return sculpted([ball((0, 0, 0), 0.125, CLAY, "iron")], 0.035, 90, at, seed=seed)


def gull(at: tuple[float, float, float]) -> list[Part]:
    """What is left of the ship's last gull, wings half open."""
    x, y, z = at
    made = [sculpted([limb([(0, 0.13, 0.0), (0, 0, 0.05), (0, -0.10, 0.10)], [0.030, 0.060, 0.035], CLAY, "bone"), limb([(0, -0.10, 0.10), (0, -0.16, 0.22), (0, -0.15, 0.32)], [0.020, 0.016, 0.020], CLAY, "bone", melt=0.01), ball((0, -0.17, 0.35), (0.036, 0.050, 0.040), CLAY, "bone", melt=0.01), limb([(0, -0.20, 0.345), (0, -0.30, 0.325), (0, -0.33, 0.30)], [0.022, 0.014, 0.004], CLAY, "horn", melt=0.01)], 0.017, 240, at, seed=60)]
    for side in (-1, 1):
        made += [pole([(x + side * 0.04, y - 0.04, z + 0.09), (x + side * 0.24, y + 0.04, z + 0.26)], [0.013, 0.011], "bone", 4, seed=61 + side), pole([(x + side * 0.24, y + 0.04, z + 0.26), (x + side * 0.46, y - 0.02, z + 0.16)], [0.011, 0.005], "bone", 4, seed=63 + side), remains.rag(((x + side * 0.12, y + 0.0, z + 0.16), (x + side * 0.42, y + 0.0, z + 0.18)), 0.20, "bandage", 65 + side, 6, 2, 0.02, ragged=0.8, out=(0, 1, 0))]
    return made


SHAPES = {
    "grim_barnacled_rock": barnacled_rock,
    "grim_dead_helm": dead_helm,
    "grim_deck_gun": deck_gun,
    "grim_fallen_mast": fallen_mast,
    "grim_great_anchor": great_anchor,
    "grim_last_rowboat": last_rowboat,
    "grim_siren_prow": siren_prow,
    "grim_wreck_ribs": wreck_ribs,
}
