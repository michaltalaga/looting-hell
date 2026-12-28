"""What grows in Hell without being asked to: eyes, mouths, mushrooms, thorns, and a tree that was somebody."""
import numpy as np

import remains
from forms import ball, cut_off, limb
from part import Part, Prop, Stain, lathe, moved, pole, turned
from sculpted import sculpted
from woods import face_of, grown, noose

from infernal.bits import CLAY, arm, boulder, drift, put, spikes
from infernal.chapel import running
from infernal.flesh import veins


def eye_stalk() -> Prop:
    """An eye as big as a barrel on a stalk of meat; it has seen you, and it doesn't blink."""
    skin = "flesh"
    body = [limb([(0, 0.06, 0.10), (0.03, 0.05, 0.45), (-0.02, 0.06, 0.82), (0, 0.10, 1.16)], [(0.44, 0.42), (0.29, 0.27), (0.25, 0.24), (0.36, 0.34)], CLAY, skin)]
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 9, endpoint=False)):
        bow, reach = 0.22 * (-1) ** index, 0.84 + 0.08 * (index % 3 == 0)
        body += [limb([(0.20 * np.cos(a), 0.06 + 0.20 * np.sin(a), 0.42), (0.48 * np.cos(a), 0.04 + 0.48 * np.sin(a), 0.17), (0.72 * np.cos(a + bow * 0.5), 0.02 + 0.70 * np.sin(a + bow * 0.5), 0.10), (reach * np.cos(a + bow), reach * np.sin(a + bow), 0.03)], [0.15, 0.125, 0.085, 0.030], CLAY, skin, melt=0.06)]
    # The lids: a hood of skin that the eye looks out of.
    middle = np.array((0.0, 0.0, 1.45))
    body += [ball(tuple(middle + (0, 0.07, 0.0)), (0.58, 0.52, 0.55), CLAY, skin, melt=0.10), ball(tuple(middle + (0, -0.34, -0.02)), (0.50, 0.40, 0.36), CLAY, skin, turned((0, 5, 0)), melt=0.02, cut=True)]
    body += [limb([tuple(middle + (x, -0.36 + 0.5 * abs(x) ** 2, z)) for x, z in line], [0.045, 0.075, 0.080, 0.075, 0.045], CLAY, "dead_skin", melt=0.03) for line in (((-0.50, 0.02), (-0.28, 0.28), (0.0, 0.37), (0.28, 0.29), (0.50, 0.05)), ((-0.50, -0.02), (-0.28, -0.29), (0.0, -0.37), (0.28, -0.28), (0.50, 0.03)))]
    parts = [sculpted(body, 0.042, 2600, seed=20)]
    # The ball itself, its iris and its pupil, slit like a goat's.
    parts += [sculpted([ball((0, 0, 0), (0.47, 0.47, 0.47), CLAY, "wax"), ball((0, -0.30, 0.0), (0.225, 0.20, 0.225), CLAY, "sulphur", melt=0.01), ball((0, -0.44, 0), (0.150, 0.075, 0.046), CLAY, "pit", melt=0.004)], 0.030, 760, tuple(middle), turned((2, 0, 6)), seed=21)]
    parts += veins([[tuple(middle + 0.475 * np.array((np.sin(a) * np.sin(b), -np.cos(b), np.cos(a) * np.sin(b)))) for b in np.linspace(1.15, 0.60, 4)] for a in np.radians((20, 62, 100, 145, 190, 228, 268, 312, 345))], 0.011, 22, "gore")
    parts += [pole([tuple(middle + (x, -0.38 + 0.3 * abs(x), z)), tuple(middle + (x * 1.12, -0.52, z + 0.06)), tuple(middle + (x * 1.20, -0.58, z + 0.17))], [0.020, 0.014, 0.003], "pit", 4, seed=34 + index) for index, (x, z) in enumerate(((-0.36, 0.26), (-0.18, 0.37), (0.0, 0.41), (0.18, 0.38), (0.36, 0.28)))]
    # What it watched last.
    parts += [arm((0.62, -0.60, 0.06), (24, 0, -20), 0.50, 40, triangles=250, grip=1.2), remains.skull((-0.52, -0.72, 0.16), 0.27, (-16, 0, -14), True, 250, seed=41), *[pole([tuple(middle + (x, -0.46, -0.32)), tuple(middle + (x, -0.40, -0.50)), tuple(middle + (x * 0.8, -0.24, -0.78))], [0.026, 0.020, 0.030], "slime", 5, 1, 42 + index) for index, x in enumerate((-0.16, 0.05, 0.20))]]
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (0.62, -0.6, 0.1), (0.25, 0.25, 0.15)),))


def maw() -> Prop:
    """A mouth in the ground, as wide as a well and never full."""
    skin = "flesh"
    body = [ball((0, 0.08, 0.52), (0.72, 0.48, 0.60), CLAY, skin), ball((0, 0.16, 0.20), (0.74, 0.46, 0.28), CLAY, skin, melt=0.10)]
    body += [ball((0, -0.26, 0.60), (0.50, 0.44, 0.37), CLAY, "gore", turned((0, 6, 0)), melt=0.04, cut=True, lined=True)]
    body += [limb([(0.57 * np.cos(a), -0.28 - 0.06 * abs(np.sin(a)), 0.60 + 0.45 * np.sin(a)) for a in np.linspace(low, low + np.pi, 6)], [0.10, 0.135, 0.150, 0.150, 0.135, 0.10], CLAY, "dead_skin", melt=0.04) for low in (0.0, np.pi)]
    body += [limb([(0.05, 0.05, 0.34), (0.02, -0.28, 0.42), (-0.06, -0.52, 0.30), (-0.10, -0.60, 0.10)], [(0.22, 0.10), (0.20, 0.085), (0.16, 0.06), (0.05, 0.03)], CLAY, "meat", melt=0.02)]
    for index, (x, y, wide) in enumerate(((-0.62, 0.10, 0.20), (0.60, 0.16, 0.22), (0.30, 0.44, 0.24), (-0.34, 0.42, 0.22))):
        body.append(ball((x, y, 0.14), (wide, wide, 0.17), CLAY, skin, melt=0.10))
    parts = [sculpted(body, 0.036, 2400, seed=20)]
    rng = np.random.default_rng(4)
    for index, a in enumerate(np.linspace(0, 2 * np.pi, 17, endpoint=False)):
        if index in (12, 13):
            continue
        long = rng.uniform(0.15, 0.25)
        root = np.array((0.49 * np.cos(a), -0.30, 0.60 + 0.37 * np.sin(a)))
        tip = np.array(((0.49 - long) * np.cos(a), -0.36, 0.60 + (0.37 - long) * np.sin(a)))
        parts.append(pole([tuple(root), tuple(0.5 * (root + tip) + (0, -0.035, 0)), tuple(tip)], [0.050, 0.036, 0.004], "bone", 5, 1, 30 + index, 0.08))
        # A second ring stands behind the first.
        if index % 2:
            parts.append(pole([(0.40 * np.cos(a), -0.12, 0.60 + 0.29 * np.sin(a)), (0.24 * np.cos(a), -0.17, 0.60 + 0.16 * np.sin(a))], [0.038, 0.004], "old_bone", 4, seed=50 + index))
    parts += [arm((-0.16, -0.36, 0.44), (62, 14, 0), 0.40, 70, triangles=240, grip=0.8), remains.skull((0.36, -0.52, 0.12), 0.21, (-16, 0, 20), True, 230, seed=71), *[pole([(x, -0.40, 0.94), (x + 0.01, -0.42, 0.78), (x, -0.41, 0.62 - 0.05 * index)], [0.016, 0.009, 0.014], "slime", 4, 1, 72 + index) for index, x in enumerate((-0.22, 0.08, 0.27))]]
    return Prop(parts, 1024, mud=0.4, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0, -0.45, 0.25), (0.4, 0.2, 0.22)),))


def mushroom(at: tuple[float, float], tall: float, wide: float, lean: tuple[float, float], seed: int, wails: float | None = None) -> list[Part]:
    """A mushroom taller than a man, gills under its cap; where it `wails`, whoever feeds it shows in its stem, at that height."""
    x, y = at
    top = np.array((x + lean[0], y + lean[1], tall - wide * 0.42))
    stem = [limb([(x, y, 0.10), (x + lean[0] * 0.1, y + lean[1] * 0.1, tall * 0.30), tuple(top + (0, 0, 0.05))], [wide * 0.34, wide * 0.21, wide * 0.19], CLAY, "fungus"), ball((x, y, 0.12), (wide * 0.42, wide * 0.42, 0.20), CLAY, "fungus", melt=0.08)]
    stem += [limb([(x + wide * 0.22 * np.cos(a) + lean[0] * 0.55, y + wide * 0.22 * np.sin(a) + lean[1] * 0.55, tall * 0.60), (x + wide * 0.33 * np.cos(a) + lean[0] * 0.5, y + wide * 0.33 * np.sin(a) + lean[1] * 0.5, tall * 0.51)], [(0.06, 0.03), (0.035, 0.012)], CLAY, "fungus", (-np.sin(a), np.cos(a), 0), melt=0.03) for a in np.linspace(0, 2 * np.pi, 9, endpoint=False)]
    if wails is not None:
        stem += put(face_of("dead_skin"), (x + lean[0] * 0.2, y - wide * 0.17, wails), wide * 0.62, (-6, 0, 0))
    cap = [ball((0, 0, 0), (wide * 0.62, wide * 0.60, wide * 0.36), CLAY, "violet_cap"), ball((0, 0, -wide * 0.30), (wide * 0.60, wide * 0.58, wide * 0.30), CLAY, "old_bone", cut=True, lined=True, melt=0.02)]
    rng = np.random.default_rng(seed)
    for _ in range(8):
        a, b = rng.uniform(0, 2 * np.pi), rng.uniform(0.25, 1.05)
        cap.append(ball((wide * 0.61 * np.sin(b) * np.cos(a), wide * 0.59 * np.sin(b) * np.sin(a), wide * 0.35 * np.cos(b)), (wide * 0.085, wide * 0.085, wide * 0.040), CLAY, "bone", melt=0.01))
    tilt = turned((float(np.degrees(np.arctan2(-lean[1], tall))) * 1.6, float(np.degrees(np.arctan2(lean[0], tall))) * 1.6, 0))
    parts = [sculpted(stem, 0.040, 620 if wails is None else 1100, seed=seed), sculpted(cap, 0.040, 620, tuple(top + (0, 0, wide * 0.10)), tilt, seed=seed + 1)]
    return parts + [moved(pole([(wide * 0.10 * np.cos(a), wide * 0.10 * np.sin(a), -wide * 0.02), (wide * 0.54 * np.cos(a), wide * 0.52 * np.sin(a), -wide * 0.10)], [0.012, 0.016], "old_bone", 3, seed=seed + 2 + index), tuple(top + (0, 0, wide * 0.10)), tilt) for index, a in enumerate(np.linspace(0, 2 * np.pi, 16, endpoint=False))]


def mushrooms() -> Prop:
    """Corpse mushrooms, taller than who they grow on."""
    parts = [*mushroom((-0.08, 0.22), 2.25, 1.10, (0.06, 0.02), 10, 1.02), *mushroom((0.62, -0.08), 1.52, 0.86, (0.14, -0.06), 40), *mushroom((-0.70, -0.16), 1.18, 0.78, (-0.12, -0.06), 70)]
    parts += [drift([(-0.05, -0.05, 0.92, 0.66, 0.15), (0.50, 0.30, 0.44, 0.40, 0.11)], "soil", 100, 180, 0.08)]
    # The corpse: what is left of one lies between them, and gives still.
    parts += [remains.skull((0.12, -0.66, 0.26), 0.28, (-14, 0, 10), True, 260, seed=101), *remains.ribs((-0.24, -0.52, 0.28), 0.46, (-72, 0, 24), 5, 102), *remains.claw((0.44, -0.72, 0.18), 0.20, (-70, 0, -30), 0.9, 106), remains.bone((-0.62, -0.62, 0.14), (-0.98, -0.40, 0.09), 0.036, 108)]
    for index, (x, y, tall) in enumerate(((-0.30, -0.66, 0.30), (-0.40, -0.58, 0.22), (0.24, -0.58, 0.44), (0.92, -0.36, 0.30), (1.00, -0.26, 0.20), (-1.02, 0.12, 0.28))):
        parts += [pole([(x, y, 0.06), (x + 0.02, y, tall)], [0.026, 0.018], "fungus", 5, 1, 112 + index), lathe([(0.0, -0.02), (0.080, -0.018), (0.082, 0.004), (0.045, 0.055), (0.0, 0.068)], "violet_cap", 8, (x + 0.02, y, tall), seed=120 + index, rough=0.10)]
    return Prop(parts, 1024, mud=0.4, moss=0.25, shade_reach=0.35, stains=(Stain("blood", (-0.05, -0.55, 0.2), (0.4, 0.25, 0.12)),))


def rose(at: tuple[float, float, float], size: float, turn: tuple[float, float, float], seed: int) -> list[Part]:
    """A rose that has been given blood, each ring of its petals lower and wider than the one within."""
    made = [lathe([(0.0, 0.0), (0.05, 0.02), (0.035, 0.09), (0.0, 0.10)], "gore", 6, seed=seed, rough=0.10)]
    for ring_index, (radius, high, count) in enumerate(((0.060, 0.125, 5), (0.105, 0.115, 6), (0.160, 0.085, 7))):
        for index in range(count):
            a = 2 * np.pi * index / count + ring_index * 0.5
            out, across = np.array((np.cos(a), np.sin(a), 0.0)), np.array((-np.sin(a), np.cos(a), 0.0))
            wide = radius * 0.85
            line = [out * 0.02, out * radius * 0.80 + (0, 0, high * 0.45), out * radius * 1.10 + (0, 0, high)]
            made.append(moved(sculpted([limb([tuple(point) for point in line], [(wide * 0.5, 0.012), (wide, 0.012), (wide * 0.6, 0.010)], CLAY, "red_cloth", tuple(across))], 0.011, 34, seed=seed + 1 + ring_index * 8 + index), (0, 0, 0)))
    return [moved(part.but(points=(part.points * (size / 0.2)).astype(np.float32)), at, turned(turn)) for part in made]


def thorns() -> Prop:
    """A thicket whose thorns are as long as daggers; it flowers where somebody hangs in it."""
    rng = np.random.default_rng(23)
    parts = []
    for index in range(9):
        a = 2 * np.pi * index / 9 + rng.uniform(-0.2, 0.2)
        out, across = np.array((np.cos(a), np.sin(a), 0.0)), np.array((-np.sin(a), np.cos(a), 0.0)) * (-1) ** index
        reach, high = rng.uniform(0.62, 0.80), rng.uniform(0.62, 1.12)
        line = [out * reach * 0.95 + (0, 0, -0.04), out * reach + across * 0.10 + (0, 0, high * 0.55), out * reach * 0.62 + across * 0.30 + (0, 0, high), out * reach * 0.05 + across * 0.42 + (0, 0, high * 0.92), -out * reach * 0.42 + across * 0.28 + (0, 0, high * 0.52), -out * reach * 0.60 - across * 0.02 + (0, 0, high * 0.22), -out * reach * 0.52 - across * 0.18 + (0, 0, high * 0.36)]
        line = np.array(line)
        parts.append(pole([tuple(point) for point in line], [0.085, 0.078, 0.066, 0.056, 0.044, 0.032, 0.008], "bark", 6, 2, 10 + index, 0.10))
        tips = []
        for share in np.linspace(0.4, 5.2, 11):
            low = int(share)
            spot = line[low] + (line[low + 1] - line[low]) * (share - low)
            way = rng.normal(0, 1, 3)
            along = line[low + 1] - line[low]
            way -= along * (way @ along) / (along @ along)
            way /= np.linalg.norm(way)
            tips.append((tuple(spot + way * 0.03), tuple(spot + way * rng.uniform(0.15, 0.22) + along / np.linalg.norm(along) * 0.05)))
        parts += spikes(tips, 0.022, 40 + index * 12, "goat_horn")
    parts += rose((0.16, -0.62, 0.86), 0.21, (62, 0, 12), 200) + rose((-0.44, -0.50, 1.02), 0.18, (48, 0, -30), 230) + rose((0.58, 0.06, 1.06), 0.19, (24, 20, 40), 260)
    # Who it flowers on.
    parts += [remains.skull((-0.10, -0.40, 0.66), 0.27, (-8, 6, -10), True, 260, seed=290), *remains.ribs((-0.08, -0.22, 0.34), 0.44, (-14, 0, 8), 5, 291), arm((0.36, -0.46, 0.52), (34, 34, 0), 0.50, 296, triangles=250, grip=1.0), *remains.claw((-0.56, -0.62, 0.36), 0.20, (-30, -40, 0), 1.0, 297), remains.rag(((-0.62, -0.20, 1.04), (-0.34, -0.36, 1.00)), 0.50, "sacking", 299, 5, 5, 0.03, ragged=0.8)]
    return Prop(parts, 1024, mud=0.35, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.0, -0.4, 0.5), (0.45, 0.3, 0.4)),))


def harpy_nest() -> Prop:
    """The nest the harpies built on a stump of the wood of suicides, out of its branches and its people; something in one egg is awake."""
    rng = np.random.default_rng(29)
    stump = [limb([(0, 0, 0.12), (0, 0, 0.50), (0, 0, 0.92)], [0.92, 0.72, 0.80], CLAY, "bark")] + [limb([(0.62 * np.cos(a), 0.62 * np.sin(a), 0.52), (1.02 * np.cos(a + 0.1), 1.02 * np.sin(a + 0.1), 0.17), (1.54 * np.cos(a + 0.2), 1.54 * np.sin(a + 0.2), 0.02)], [0.25, 0.17, 0.045], CLAY, "bark", melt=0.10) for a in np.linspace(0.3, 0.3 + 2 * np.pi, 8, endpoint=False)]
    stump += [*put(face_of("bark"), (0.0, -0.66, 0.52), 0.84, (-10, 0, 4)), cut_off((0, 0, -0.03), (0, 0, -1), 1.5, CLAY, "bark")]
    parts = [sculpted(stump, 0.060, 1700, seed=10)]
    # The nest: a ring of sticks, each laid round it a little askew, pale bones among them.
    for index in range(74):
        row = index / 74
        a = index * 2.399 + rng.uniform(-0.1, 0.1)
        radius = 1.08 + 0.36 * row + rng.uniform(-0.08, 0.08)
        out, across = np.array((np.cos(a), np.sin(a), 0.0)), np.array((-np.sin(a), np.cos(a), 0.0))
        spot = out * radius + (0, 0, 0.92 + 0.56 * row + rng.uniform(-0.04, 0.04))
        half, tilt = rng.uniform(0.34, 0.54), rng.uniform(-0.16, 0.16)
        first, last = spot - across * half - out * 0.13 - (0, 0, tilt), spot + across * half - out * 0.09 + (0, 0, tilt)
        if index % 9 == 4:
            parts.append(remains.bone(tuple(spot - across * half * 0.8 - out * 0.05 - (0, 0, tilt)), tuple(spot + across * half * 0.8 - out * 0.02 + (0, 0, tilt)), 0.040, 20 + index, ))
        else:
            parts.append(pole([tuple(first), tuple(spot + out * 0.04), tuple(last)], [0.036, 0.042, 0.010], "bark" if index % 3 else "dark_wood", 4, 1, 20 + index, 0.12))
    parts += [lathe([(0.0, 0.0), (0.60, 0.04), (0.98, 0.24), (1.10, 0.42)], "dead_leaf", 14, (0, 0, 0.98), seed=100, rough=0.08)]
    # Three eggs; one is hatching.
    for index, (x, y, lean, size) in enumerate(((-0.42, 0.16, -14, 0.36), (0.38, 0.28, 12, 0.34), (0.04, -0.36, 4, 0.37))):
        egg = [ball((0, 0, 0), (size * 0.74, size * 0.74, size), CLAY, "eggshell")]
        if index == 2:
            egg += [ball((0.02, -size * 0.55, size * 0.42), (size * 0.42, size * 0.45, size * 0.34), CLAY, "gore", cut=True, lined=True), *[limb([(x0 * size, -size * 0.66, z0 * size), (x1 * size, -size * 0.60, z1 * size)], [0.013, 0.006], CLAY, "pit", cut=True, lined=True) for x0, z0, x1, z1 in ((0.3, 0.2, 0.52, -0.2), (-0.3, 0.2, -0.44, -0.12), (0.0, 0.1, 0.06, -0.30))]]
        parts.append(sculpted(egg, 0.034, 420, (x, y, 1.10 + size * 0.72), turned((lean * 0.4, lean, 0)), seed=110 + index))
    parts += [*remains.claw((0.05, -0.62, 1.54), 0.22, (-58, 0, 6), 1.2, 116, "charred", 1.2), remains.skull((-0.14, -1.16, 1.42), 0.28, (-10, 0, -8), True, 260, seed=118), remains.skull((1.06, -0.44, 1.44), 0.26, (-6, 0, 56), True, 230, "old_bone", 119), *remains.ribs((0.66, -0.92, 1.36), 0.42, (-20, 0, 30), 5, 120), arm((-0.86, -0.82, 1.14), (52, 0, -40), 0.54, 126, triangles=250), remains.rag(((-0.40, -1.20, 1.20), (-0.04, -1.26, 1.16)), 0.62, "red_cloth", 127, 6, 6, 0.04, ragged=0.8)]
    # Feathers as long as an arm.
    for index, (x, y, z, turn) in enumerate(((0.92, 0.72, 1.44, 30), (-1.10, 0.30, 1.42, 110), (0.42, -1.06, 1.36, -20))):
        parts.append(sculpted([limb([(0, 0, 0), (0, 0.02, 0.22), (0.02, 0.05, 0.46)], [(0.03, 0.008), (0.075, 0.010), (0.02, 0.006)], CLAY, "black_cloth"), limb([(0, 0, -0.10), (0, 0.01, 0.2), (0.02, 0.05, 0.44)], [0.011, 0.009, 0.005], CLAY, "bone", melt=0.004)], 0.014, 90, (x, y, z), turned((28, 0, turn)), seed=130 + index))
    parts += running([(-0.10, -0.98, 0.42, 0.28)], 136) + [boulder((0.90, -1.10, 0.05), (0.18, 0.13, 0.05), "dung", 138, 50, 2)]
    return Prop(parts, 2048, mud=0.35, moss=0.25, shade_reach=0.45, stains=(Stain("blood", (0.04, -0.5, 1.5), (0.35, 0.3, 0.2)), Stain("blood", (-0.8, -0.85, 1.2), (0.3, 0.3, 0.3))))


def wailing_tree() -> Prop:
    """One of the wood of the suicides: the bark has grown over all of them but the face, and where a branch breaks it bleeds."""
    rng = np.random.default_rng(37)
    trunk = [limb([(0, 0.10, 0.10), (0.05, 0.14, 0.85), (-0.05, 0.14, 1.60), (0.05, 0.12, 2.28)], [(0.70, 0.56), (0.56, 0.46), (0.55, 0.46), (0.34, 0.30)], CLAY, "bark", grain=(0, 0, 1))]
    trunk += [limb([(0.40 * np.cos(a), 0.10 + 0.34 * np.sin(a), 0.55), (0.86 * np.cos(a), 0.08 + 0.66 * np.sin(a), 0.19), (1.72 * np.cos(a + bow), 0.05 + 1.34 * np.sin(a + bow), 0.0)], [0.23, 0.16, 0.040], CLAY, "bark", melt=0.10) for a, bow in ((-2.6, 0.2), (-1.95, -0.15), (-1.15, 0.15), (-0.5, -0.2), (0.4, 0.2), (1.3, -0.2), (2.5, 0.2))]
    # Welts of bark closing over it from both sides, like curtains.
    trunk += put(face_of("dead_skin"), (0.0, -0.30, 1.30), 1.50, (-6, 0, 2))
    trunk += [limb([(side * 0.44, -0.18, 0.56), (side * 0.56, -0.24, 1.10), (side * 0.52, -0.22, 1.70), (side * 0.18, -0.24, 2.12)], [0.13, 0.12, 0.13, 0.12], CLAY, "bark", melt=0.07) for side in (-1, 1)] + [cut_off((0, 0, -0.03), (0, 0, -1), 1.5, CLAY, "bark")]
    parts = [sculpted(trunk, 0.048, 2900, seed=10)]
    limbs = (((-0.12, 0.10, 2.10), (-0.90, -0.10, 0.55), 1.10, 0.20), ((0.16, 0.10, 2.10), (0.92, -0.14, 0.60), 1.06, 0.20), ((0.04, 0.12, 2.24), (0.12, 0.20, 1.0), 0.94, 0.20), ((-0.02, 0.24, 1.92), (-0.45, 0.85, 0.55), 0.86, 0.15), ((0.10, 0.22, 2.00), (0.50, 0.80, 0.50), 0.86, 0.15), ((-0.42, 0.06, 1.42), (-1.0, -0.20, 0.42), 0.76, 0.13))
    for index, (start, way, long, thick) in enumerate(limbs):
        parts += grown(np.array(start), np.array(way), long, thick, rng, 2, 30 + index * 40, "bark", 0.30, 0.60, 5)
    # Its hands, that were branches once, or the other way round; what runs from its eyes and mouth.
    parts += [arm((0.54, -0.20, 1.00), (18, 38, 0), 0.62, 300, "bark", 280, 1.0), pole([(0.47, 0.0, 1.62), (0.74, -0.12, 1.78)], [0.105, 0.088], "bark", 6, seed=301, rough=0.1), lathe([(0.0, 0.0), (0.082, 0.0), (0.0, 0.02)], "gore", 7, (0.745, -0.122, 1.785), turned((24, 62, 0)), 302)]
    parts += running([(0.74, -0.16, 1.72, 0.44)], 304) + [pole([(x, y, z), (x * 1.04, y - 0.035, z - drop * 0.5), (x * 1.02, y - 0.01, z - drop)], [0.042, 0.030, 0.040], "gore", 5, 1, 306 + index) for index, (x, y, z, drop) in enumerate(((-0.21, -0.72, 1.40, 0.34), (0.23, -0.72, 1.40, 0.26), (-0.06, -0.70, 0.80, 0.44), (0.08, -0.70, 0.78, 0.60)))]
    parts += noose((-0.95, -0.12, 2.52), 0.70, 320) + noose((0.98, -0.12, 2.54), 0.44, 330)
    parts += [remains.skull((-0.62, -0.86, 0.14), 0.27, (-14, 0, -16), True, 250, seed=340), *remains.candle((0.42, -0.90, 0.02), 0.16, 0.042, 341), *remains.candle((0.54, -0.82, 0.02), 0.10, 0.036, 343)]
    return Prop(parts, 1024, mud=0.4, moss=0.35, shade_reach=0.45, stains=(Stain("blood", (0.02, -0.65, 0.62), (0.25, 0.3, 0.45)), Stain("blood", (0.0, -0.95, 0.05), (0.35, 0.3, 0.1))))


SHAPES = {
    "grim_eye_stalk": eye_stalk,
    "grim_harpy_nest": harpy_nest,
    "grim_maw": maw,
    "grim_mushrooms": mushrooms,
    "grim_thorns": thorns,
    "grim_wailing_tree": wailing_tree,
}
