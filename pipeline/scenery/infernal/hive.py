"""The hive of the Lord of the Flies: wax, eggs and shells, all of it warm, and all of it fed on somebody."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, all_moved, lathe, moved, panel, pole, sheet, turned
from sculpted import sculpted
from timber import beam
from woods import face_of

from infernal.bits import CLAY, arm, bones, drift, put, ring, screaming


def leg(joints: list[tuple[float, float, float]], thick: float, seed: int, paint: str = "chitin") -> list[Part]:
    """An insect's leg: swollen at each joint, bristled, ending in a claw."""
    made = []
    for index, (start, end) in enumerate(zip(joints, joints[1:])):
        first, last = np.array(start), np.array(end)
        share = thick * (1 - 0.22 * index)
        made.append(pole([start, tuple(first + (last - first) * 0.30), tuple(first + (last - first) * 0.85), end], [share * 0.62, share, share * 0.55, share * 0.75 if index < len(joints) - 2 else share * 0.10], paint, 6, seed=seed + index, rough=0.10))
        side = np.cross(last - first, (0.3, 0.2, 1.0))
        side /= np.linalg.norm(side)
        made += [pole([tuple(first + (last - first) * at), tuple(first + (last - first) * (at + 0.08) + side * way * share * 2.6)], [share * 0.24, 0.002], paint, 3, seed=seed + 10 + place) for place, (at, way) in enumerate(((0.45, 1), (0.62, -1), (0.75, 1)))]
    return made


def cell(at: tuple[float, float, float], radius: float, seed: int) -> Part:
    """The wall of one cell of a comb, open to the front."""
    corner = np.radians(np.arange(6) * 60)
    line = [(radius * np.cos(each), 0.0, radius * np.sin(each)) for each in corner]
    return moved(pole([*line, line[0], line[1]], [0.050] * 8, "beeswax", 4, seed=seed, rough=0.14, ends=(False, False)), at)


def hive_mound() -> Prop:
    """A mound the flies built, three men tall, out of earth, wax and people; its holes glow like windows."""
    forms = [ball((0, 0.14, 0.30), (1.72, 1.56, 0.80), CLAY, "hive_earth"), ball((0.05, 0.05, 1.50), (1.18, 1.08, 1.30), CLAY, "hive_earth", melt=0.24), ball((0.20, 0.10, 2.85), (0.80, 0.76, 1.10), CLAY, "hive_earth", melt=0.22), ball((0.40, 0.15, 4.00), (0.42, 0.42, 0.84), CLAY, "hive_earth", melt=0.18), ball((-1.12, 0.10, 1.40), (0.44, 0.42, 1.08), CLAY, "hive_earth", melt=0.14), ball((0.98, 0.42, 1.60), (0.40, 0.40, 0.86), CLAY, "hive_earth", melt=0.14)]
    # Laid on by the mouthful, a lump at a time.
    rng = np.random.default_rng(11)
    for _ in range(46):
        turn, high = rng.uniform(0, 6.283), rng.uniform(0.15, 4.5)
        out = np.interp(high, (0, 0.8, 2.0, 3.0, 4.0, 4.8), (1.62, 1.26, 1.06, 0.76, 0.42, 0.12))
        aside = np.interp(high, (0, 1.5, 4.0), (0.0, 0.05, 0.40))
        size = rng.uniform(0.16, 0.34) * (1 - 0.10 * high)
        forms.append(ball((aside + out * np.cos(turn), 0.1 + out * 0.92 * np.sin(turn), high), (size, size, size * rng.uniform(0.55, 0.9)), CLAY, "hive_earth", melt=0.05))
    # Wax ran down it from every hole.
    holes = ((-0.10, -1.18, 1.35, 0.33), (0.62, -0.96, 1.95, 0.22), (-0.45, -0.96, 2.20, 0.20), (0.25, -0.70, 3.00, 0.25), (-1.15, -0.36, 2.00, 0.16), (0.50, -0.28, 3.95, 0.15), (0.95, -1.06, 0.85, 0.19))
    for x, y, z, size in holes:
        forms += [ball((x, y, z), (size * 1.05, size * 0.9, size * 1.05), CLAY, "beeswax", melt=0.10), limb([(x, y - 0.03, z - size), (x * 1.06, y - 0.14, z - size * 2.2), (x * 1.10, y - 0.20, z - size * 3.6)], [size * 0.55, size * 0.36, size * 0.12], CLAY, "beeswax", melt=0.08)]
    forms += [ball((x, y - size * 0.85, z), (size * 0.72, size * 0.95, size * 0.72), CLAY, "pit", cut=True, lined=True) for x, y, z, size in holes]
    # Whoever they walled in.
    forms += [*put(face_of("hive_earth"), (-0.92, -1.14, 1.00), 0.62, (-14, 0, -34)), *put(face_of("hive_earth"), (0.42, -1.18, 2.52), 0.50, (-10, 0, 14)), *put(face_of("hive_earth"), (-0.18, -0.72, 3.62), 0.42, (-10, 0, -20))]
    parts = [sculpted(forms, 0.085, 2300, seed=10)]
    parts += [lathe([(size * 0.60, 0.0), (0.0, size * 0.22)], "flame", 7, (x, y - size * 0.10, z), turned((90, 0, 0)), 12 + index) for index, (x, y, z, size) in enumerate(holes)]
    parts += [arm((-0.52, -1.16, 0.70), (52, -10, -14), 0.62, 30, grip=1.3), arm((1.20, -0.42, 1.90), (30, 40, 40), 0.55, 31, grip=0.4), arm((-0.56, -0.50, 2.98), (50, -30, -30), 0.52, 32, grip=1.0), remains.skull((0.44, -1.30, 0.56), 0.34, (-12, 0, 10), True, 300, seed=34), remains.skull((-1.12, -1.00, 0.44), 0.30, (-16, 0, -30), True, 240, "old_bone", 35)]
    parts += remains.claw((0.52, -1.32, 1.52), 0.26, (70, 0, 10), 1.0, 36) + remains.ribs((1.22, -0.72, 0.52), 0.5, (-30, 0, 46), 5, 37, "old_bone") + bones([((-0.32, -1.38, 0.22), (0.14, -1.42, 0.16)), ((-1.42, -0.46, 0.50), (-1.62, -0.52, 0.92)), ((0.92, 0.0, 3.0), (1.22, -0.06, 3.40))], 0.032, 38)
    parts += [each for index, (at, turn, size) in enumerate((((-0.70, -0.98, 1.72), (58, 0, -34), 0.34), ((0.16, -0.38, 3.60), (70, 0, 4), 0.30), ((0.98, -0.62, 2.42), (50, 0, 56), 0.32))) for each in fly(at, turn, size, 50 + index * 12)]
    return Prop(parts, 1024, mud=0.35, moss=0.15, shade_reach=0.7, stains=tuple(Stain("blood", at, size) for at, size in (((-0.1, -1.4, 0.9), (0.30, 0.3, 0.35)), ((0.3, -0.95, 2.7), (0.22, 0.2, 0.30)))))


def fly(at: tuple[float, float, float], turn: tuple[float, float, float], size: float, seed: int) -> list[Part]:
    """A fly as long as 1 before it is made this `size`, sitting flat, its head to the front."""
    body = [sculpted([ball((0, 0.02, 0.10), (0.20, 0.24, 0.17), CLAY, "chitin"), ball((0, 0.36, 0.08), (0.19, 0.30, 0.15), CLAY, "chitin", melt=0.04), ball((0, -0.28, 0.09), (0.16, 0.12, 0.13), CLAY, "chitin", melt=0.02), *[ball((side * 0.12, -0.32, 0.12), (0.09, 0.09, 0.10), CLAY, "gore") for side in (-1, 1)]], 0.05, 130, (0, 0, 0), None, size, seed)]
    for side in (-1, 1):
        body.append(panel([(0.0, 0.0), (0.20, 0.20), (0.24, 0.56), (0.10, 0.70), (-0.02, 0.40)], 0.012, "web", (side * 0.08 * size, 0.0, 0.24 * size), turned((0, side * 8, side * -14)) @ np.diag((side * size, size, 1.0)), seed + 3 + side))
        body += [pole([(side * 0.14 * size, y * size, 0.06 * size), (side * 0.40 * size, (y + lean) * size, 0.14 * size), (side * 0.50 * size, (y + lean * 1.7) * size, -0.04 * size)], [0.026 * size, 0.022 * size, 0.008 * size], "chitin", 3, seed=seed + 5 + index) for index, (y, lean) in enumerate(((-0.12, -0.16), (0.04, 0.02), (0.18, 0.18)))]
    return all_moved(body, at, turned(turn))


def comb_wall() -> Prop:
    """A length of honeycomb as tall as a man, some cells sealed, some lit, some let."""
    lit = {(0, 2), (2, 1), (4, 3), (6, 0)}
    sealed = {(1, 0), (3, 2), (5, 1), (6, 3), (0, 0), (4, 0)}
    parts = [sculpted([ball((x, 0.12, 1.0 + lift), (0.62, 0.19, 1.06 + tall), CLAY, "mud", melt=0.16) for x, lift, tall in ((-1.14, 0.0, 0.0), (-0.38, 0.02, 0.06), (0.40, 0.0, 0.0), (1.20, 0.04, 0.04))] + [ball((x, 0.10, 0.08), (0.70, 0.24, 0.20), CLAY, "mud", melt=0.10) for x in (-1.0, 0.1, 1.15)], 0.075, 900, seed=10)]
    seed = 20
    for col in range(7):
        for row in range(4 if col % 2 == 0 else 3):
            x, z = (col - 3) * 0.47, 0.32 + row * 0.53 + (0.265 if col % 2 else 0)
            seed += 3
            parts.append(cell((x, -0.17, z), 0.262, seed))
            if (col, row) in lit:
                parts.append(lathe([(0.225, 0.0), (0.12, 0.045), (0.0, 0.055)], "flame", 6, (x, -0.075, z), turned((90, 0, 0)), seed + 1, 0.05))
            elif (col, row) in sealed:
                parts.append(sculpted([ball((0, 0, 0), (0.225, 0.11, 0.225), CLAY, "wax"), ball((0.05, -0.06, -0.06), (0.10, 0.08, 0.12), CLAY, "wax", melt=0.05)], 0.05, 80, (x, -0.10, z), seed=seed + 1))
            else:
                parts.append(lathe([(0.235, 0.0), (0.0, 0.01)], "pit", 6, (x, -0.085, z), turned((90, 0, 0)), seed + 1))
    # Three are let: a face, a skull and a pair of hands.
    parts += [screaming((0.0, -0.13, 1.645), 0.40, (0, 0, 6), "wax", 200, 260, 0.5), remains.skull((0.47, -0.15, 0.86), 0.31, (-4, 0, 10), True, 270, seed=201), *[arm((x, -0.06, 1.24), (78, 0, side * 10), 0.24, 202 + side, triangles=130, grip=1.4) for side, x in ((-1, -0.55), (1, -0.40))]]
    parts += [pole([(x, -0.20, z), (x + 0.02, -0.23, z - long * 0.5), (x, -0.22, z - long)], [thick, thick * 0.8, thick * 0.35], "beeswax", 6, seed=210 + index, rough=0.14) for index, (x, z, long, thick) in enumerate(((-1.20, 0.12, 0.14, 0.09), (-1.38, 1.14, 0.42, 0.055), (0.25, 0.12, 0.13, 0.10), (0.92, 0.55, 0.48, 0.06), (1.35, 0.11, 0.12, 0.09), (-0.30, 0.52, 0.36, 0.05), (0.50, 1.66, 0.34, 0.05)))]
    parts += fly((-0.94, -0.26, 1.36), (90, 20, 0), 0.34, 230) + fly((1.22, -0.10, 2.02), (24, 0, -30), 0.34, 250) + [arm((1.56, -0.04, 1.02), (60, 0, 30), 0.34, 270, triangles=140, grip=0.8)]
    return Prop(parts, 1024, mud=0.3, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.47, -0.2, 0.62), (0.18, 0.15, 0.22)), Stain("blood", (0.0, -0.2, 1.38), (0.16, 0.15, 0.22))))


def giant_fly() -> Prop:
    """A fly the size of a calf, wiping its front legs on somebody's scalp."""
    forms = [ball((0, 0.12, 0.98), (0.44, 0.47, 0.40), CLAY, "chitin"), *[ball((0, 0.62 + step * 0.26, 0.96 - step * 0.075), (0.40 - step * 0.060, 0.22, 0.35 - step * 0.055), CLAY, "chitin", melt=0.03) for step in range(4)], ball((0, -0.50, 0.98), (0.27, 0.20, 0.25), CLAY, "chitin", melt=0.03), ball((0, -0.10, 1.26), (0.24, 0.20, 0.16), CLAY, "hide", melt=0.08)]
    parts = [sculpted(forms, 0.050, 900, seed=10), *[sculpted([ball((0, 0, 0), (0.20, 0.185, 0.245), CLAY, "gore")], 0.05, 150, (side * 0.235, -0.60, 1.08), turned((0, side * 12, side * -14)), seed=11 + side) for side in (-1, 1)]]
    # Bands of dirty yellow, and bristles.
    parts += [ring((0, 0.76 + step * 0.26, 0.93 - step * 0.075), 0.375 - step * 0.062, 0.030, (96, 0, 0), "comb", 12, 14 + step) for step in range(3)]
    rng = np.random.default_rng(20)
    for index in range(26):
        turn, along = rng.uniform(-1.25, 1.25), rng.uniform(-0.25, 1.30)
        wide = 0.42 - 0.17 * max(0.0, along - 0.4)
        foot = np.array((wide * np.sin(turn), along, 0.98 - 0.06 * max(0.0, along) * 2 + 0.36 * np.cos(turn) * (1 - 0.3 * max(0.0, along - 0.4))))
        way = np.array((np.sin(turn), 0.45, np.cos(turn)))
        parts.append(pole([tuple(foot - way * 0.02), tuple(foot + way * 0.13)], [0.010, 0.002], "horn", 3, seed=30 + index))
    parts += [sculpted([limb([(0, -0.62, 0.86), (0, -0.78, 0.66), (0, -0.84, 0.44)], [0.085, 0.060, 0.070], CLAY, "meat"), ball((0, -0.85, 0.41), (0.115, 0.095, 0.045), CLAY, "meat", melt=0.03)], 0.032, 170, seed=60)] + [pole([(side * 0.07, -0.72, 1.18), (side * 0.10, -0.86, 1.24), (side * 0.13, -0.90, 1.12)], [0.016, 0.013, 0.004], "chitin", 4, seed=62 + side) for side in (-1, 1)]
    for side in (-1, 1):
        parts += [*wing((side * 0.24, 0.10, 1.30), side, 66 + side)]
        for index, (y, reach, front) in enumerate(((-0.30, 0.55, -0.52), (0.20, 0.98, 0.10), (0.55, 0.88, 0.72))):
            knee = (side * (0.40 + reach * 0.55), y + (front - y) * 0.4, 1.16)
            parts += leg([(side * 0.30, y, 0.82), knee, (side * (0.42 + reach * 0.86), front - 0.06, 0.34), (side * (0.42 + reach), front - 0.16, 0.0)], 0.062, 70 + index * 40 + (20 if side > 0 else 0))
    parts += [remains.skull((0.05, -0.80, 0.13), 0.26, (-26, 0, 16), True, 220, seed=200), *bones([((-0.36, -0.52, 0.03), (0.0, -0.44, 0.03)), ((0.30, -0.30, 0.03), (0.52, -0.52, 0.03))], 0.022, 201)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0, -0.85, 0.40), (0.14, 0.14, 0.12)), Stain("blood", (0.05, -0.8, 0.2), (0.16, 0.16, 0.10))))


def wing(at: tuple[float, float, float], side: int, seed: int) -> list[Part]:
    """A torn wing held up and back, its veins dark."""
    way, wide = np.array((side * 0.62, 0.60, 0.40)), np.array((side * 0.42, -0.34, -0.02))
    rows, columns = 7, 5
    own = np.zeros((rows, columns, 3), np.float32)
    surface = np.zeros((rows, columns, 3), np.float32)
    for row, column in np.ndindex(rows, columns):
        along, across = row / (rows - 1), column / (columns - 1) - 0.5
        half = 0.12 + 0.78 * np.sin(np.pi * min(1.0, 0.04 + along * 0.99) ** 0.85)
        own[row, column] = (along * 1.45, across * half, 0)
        surface[row, column] = np.array(at) + way * along * 1.45 + wide * across * half * 1.35 + (0, 0, 0.05 * np.sin(across * 9 + along * 4))
    kept = np.ones((rows - 1, columns - 1), bool)
    kept[rows - 2, 0 if side > 0 else columns - 2] = False
    made = [sheet(surface, own, "fly_wing", seed, kept=kept)]
    for column in (0, 1, 2, 3, 4):
        made.append(pole([tuple(surface[row, column] + (0, 0, 0.008)) for row in range(0, rows - (1 if column in (0, 4) else 0), 1)], [0.020 - 0.0024 * row for row in range(rows - (1 if column in (0, 4) else 0))], "chitin", 3, seed=seed * 7 + column))
    return made


def larva() -> Prop:
    """A white grub as long as a man, curled in its own slime round what it is eating."""
    middle = [(0.78 * np.cos(a), 0.6 * np.sin(a) - 0.05) for a in np.radians(200 - np.arange(9) * 24.5)]
    sizes = (0.19, 0.26, 0.31, 0.335, 0.345, 0.335, 0.31, 0.27, 0.22)
    forms = [ball((x, y, size * 0.86), (size, size, size * 0.95), CLAY, "larva", melt=0.045) for (x, y), size in zip(middle, sizes)]
    parts = [sculpted(forms, 0.045, 900, seed=10)]
    # Folds between its rings, and stumps it crawls on.
    for index, ((x, y), (nx, ny), size) in enumerate(zip(middle, middle[1:], sizes)):
        heading = float(np.degrees(np.arctan2(ny - y, nx - x)))
        parts.append(ring(((x + nx) / 2, (y + ny) / 2, size * 0.84), size * 0.86, 0.030, (90, 0, heading + 90), "meat", 10, 20 + index))
    head = (middle[-1][0] + 0.02, middle[-1][1] - 0.24, 0.26)
    parts += [sculpted([ball((0, 0, 0), (0.20, 0.19, 0.19), CLAY, "chitin"), *[ball((side * 0.11, -0.11, 0.07), (0.05, 0.05, 0.05), CLAY, "gore", melt=0.01) for side in (-1, 1)], ball((0, -0.17, -0.06), (0.08, 0.07, 0.06), CLAY, "hollow", cut=True)], 0.035, 220, head, turned((0, 0, 14)), seed=40)]
    parts += [pole([(head[0] + side * 0.13, head[1] - 0.12, 0.20), (head[0] + side * 0.17, head[1] - 0.26, 0.16), (head[0] + side * 0.04, head[1] - 0.38, 0.12)], [0.045, 0.034, 0.006], "horn", 5, seed=42 + side) for side in (-1, 1)]
    parts += [lathe([(1.20, 0.0), (1.06, 0.045), (0.0, 0.055)], "slime", 14, seed=46, rough=0.14)]
    parts[-1] = parts[-1].but(points=(parts[-1].points * (1, 0.77, 1)).astype(np.float32))
    # Its dinner looks away.
    parts += [remains.skull((0.16, -0.34, 0.16), 0.27, (-20, 0, -30), True, 240, seed=50), *remains.ribs((-0.14, -0.02, 0.12), 0.46, (-78, 0, 40), 6, 51), *remains.claw((0.52, -0.62, 0.08), 0.22, (-78, 0, 120), 0.8, 52), *bones([((-0.46, -0.52, 0.08), (-0.10, -0.66, 0.08)), ((-0.62, -0.32, 0.08), (-0.34, -0.40, 0.09))], 0.024, 53)]
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.25, stains=(Stain("blood", (0.1, -0.3, 0.06), (0.45, 0.36, 0.06)), Stain("blood", (head[0], head[1] - 0.25, 0.2), (0.2, 0.2, 0.14))))


def egg_cluster() -> Prop:
    """A clutch of eggs laid in somebody, the ripe ones lit from inside."""
    rng = np.random.default_rng(41)
    parts = [drift([(0, 0, 0.90, 0.78, 0.22), (-0.52, -0.30, 0.44, 0.44, 0.22), (0.55, 0.20, 0.42, 0.44, 0.22)], "mud", 10, 220, 0.10)]
    spots = [(-0.60, -0.40, 0.20), (0.0, -0.56, 0.20), (0.62, -0.38, 0.20), (-0.70, 0.25, 0.20), (0.70, 0.25, 0.20), (0.0, 0.48, 0.20), (-0.32, -0.12, 0.62), (0.34, -0.10, 0.62), (0.0, 0.25, 0.65), (0.02, 0.0, 1.05)]
    for index, (x, y, z) in enumerate(spots):
        ripe = index in (1, 6, 9)
        turn = turned((rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(0, 360) if not ripe else 0))
        egg = [ball((0, 0, 0.30), (0.300, 0.300, 0.345), CLAY, "ember" if ripe else "larva"), ball((0, 0, 0.12), (0.22, 0.22, 0.16), CLAY, "ember" if ripe else "larva", melt=0.08)]
        parts.append(sculpted(egg, 0.055, 150, (x, y, z - 0.06), turn, seed=20 + index))
        # Veins run over each from below.
        for vein in range(5):
            a = vein * 1.257 + index
            parts.append(pole([tuple(np.array((x, y, z - 0.06)) + turn @ np.array((r * np.cos(a + b), r * np.sin(a + b), up))) for r, up, b in ((0.235, 0.06, 0.0), (0.312, 0.26, 0.12), (0.258, 0.48, -0.05), (0.12, 0.62, 0.15))], [0.024, 0.018, 0.012, 0.003], "meat", 3, seed=60 + index * 5 + vein))
        if ripe:
            parts.append(sculpted(put(face_of("gore"), (0, 0, 0), 1.0), 0.09, 170, (x, y - 0.270, z + 0.24), turned((-6, 0, 0)), 0.30, 120 + index))
    parts += [pole([(sx * 0.98, sy * 0.78, 0.0), (sx * 0.72, sy * 0.58, 0.46), (sx * 0.36, sy * 0.26, 0.96)], [0.060, 0.030, 0.045], "beeswax", 5, seed=140 + sx + 2 * sy, rough=0.18) for sx in (-1, 1) for sy in (-1, 1)]
    parts += [remains.skull((0.34, -0.76, 0.24), 0.27, (-20, 0, 12), True, 240, seed=150), arm((-0.40, -0.72, 0.10), (52, -14, -16), 0.40, 151, triangles=200, grip=1.2), *remains.claw((0.78, -0.62, 0.18), 0.20, (-60, 0, 70), 0.7, 152)]
    parts += fly((0.42, -0.30, 1.12), (30, 0, 30), 0.30, 160)
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0, -0.7, 0.2), (0.5, 0.25, 0.12)),))


def web_frame() -> Prop:
    """A web between two dead trees, wide as a cart, somebody wrapped up in the middle of it, still looking out."""
    rng = np.random.default_rng(6)
    parts = []
    for side in (-1, 1):
        parts += [pole([(side * 1.50, 0.02, -0.05), (side * 1.42, 0.03, 0.70), (side * 1.47, 0.0, 1.60), (side * 1.36, 0.02, 2.40), (side * 1.28, 0.0, 3.05)], [0.170, 0.115, 0.095, 0.080, 0.045], "bark", 8, 2, 10 + side, 0.14)]
        parts += [pole([(side * 1.38, 0.02, 2.30), (side * 1.12, 0.05, 2.66), (side * 0.92, 0.02, 2.88), (side * 0.70, 0.05, 3.18)], [0.062, 0.046, 0.034, 0.010], "bark", 6, 1, 14 + side, 0.14), pole([(side * 1.45, 0.0, 1.55), (side * 1.24, -0.12, 1.92), (side * 1.18, -0.22, 2.12)], [0.050, 0.030, 0.006], "bark", 5, 1, 18 + side, 0.14)]
        parts += [pole([(side * 1.48, 0.0, 0.16), (side * 1.48 + 0.18 * np.cos(a), 0.20 * np.sin(a), -0.03)], [0.09, 0.03], "bark", 5, seed=22 + index, rough=0.14) for index, a in enumerate((0.4, 1.9, 3.4, 5.0))]
    middle = np.array((0.0, 0.0, 1.65))
    spokes = [(-1.40, 0.35), (-1.42, 1.15), (-1.45, 2.00), (-1.28, 2.92), (-0.62, 3.02), (0.10, 2.98), (0.72, 3.04), (1.28, 2.92), (1.45, 2.00), (1.42, 1.15), (1.40, 0.35), (0.62, 0.05), (-0.60, 0.05)]
    parts += [pole([tuple(middle), (x, 0, z)], [0.014, 0.010], "web", 3, seed=30 + index) for index, (x, z) in enumerate(spokes)] + [pole([(-0.90, 0.03, 2.90), (0.10, 0.0, 2.98), (0.90, 0.03, 2.90)], [0.016] * 3, "web", 3, seed=48)]
    for turn, share in enumerate((0.30, 0.46, 0.62, 0.78, 0.94)):
        points = [(x * share, 0.0, middle[2] + (z - middle[2]) * share) for x, z in spokes]
        for index, (start, end) in enumerate(zip(points, points[1:] + points[:1])):
            if (turn * 5 + index * 3) % 17 in (0, 5):
                continue
            sag = (np.array(start) + np.array(end)) / 2 + (0, 0, -0.05 * share)
            sag = sag + (middle - sag) * 0.06
            parts.append(pole([start, tuple(sag), end], [0.009, 0.008, 0.009], "web", 3, seed=50 + turn * 15 + index))
    # Patches of old web, and what else was caught.
    parts += [remains.rag(((x - 0.24, -0.01, z), (x + 0.24, -0.01, z + 0.05)), drop, "web", 140 + index, 6, 5, 0.03, ragged=0.8) for index, (x, z, drop) in enumerate(((-0.95, 2.42, 0.55), (1.02, 1.22, 0.60), (0.62, 2.80, 0.40)))]
    body = [limb([(0, 0, 0.86), (0, -0.02, 1.15), (0.01, -0.03, 1.60), (0.03, -0.02, 1.98)], [0.115, 0.185, 0.225, 0.255], CLAY, "web"), ball((0.05, -0.05, 2.22), (0.165, 0.170, 0.195), CLAY, "web", melt=0.06)] + put(face_of("dead_skin"), (0.055, -0.145, 2.23), 0.27, (4, 0, 0))
    parts += [sculpted(all_shifted(body), 0.036, 760, seed=150)] + [ring((0.01 + 0.012 * index, -0.12, 0.98 + index * 0.185), 0.155 + 0.021 * index, 0.020, (rng.uniform(-14, 14), rng.uniform(-14, 14), 0), "web", 11, 152 + index) for index in range(6)]
    parts += [arm((0.20, -0.24, 1.60), (66, 24, 30), 0.34, 162, triangles=180, grip=1.3), *spider((-0.78, -0.10, 1.90), 0.36, 170), remains.skull((-1.28, -0.10, 0.12), 0.24, (-14, 0, -20), True, 200, "old_bone", 200), *bones([((0.52, -0.14, 0.03), (0.92, -0.18, 0.03)), ((0.70, -0.06, 0.03), (0.98, 0.02, 0.03))], 0.022, 201), remains.skull((0.98, -0.02, 2.36), 0.20, (0, 14, 20), False, 150, "web", 204)]
    return Prop(parts, 1024, mud=0.3, moss=0.25, shade_reach=0.35)


def all_shifted(forms: list) -> list:
    """The cocoon hangs a hand before the web."""
    return put(forms, (0, -0.10, 0))


def spider(at: tuple[float, float, float], size: float, seed: int) -> list[Part]:
    """A spider flat on its web, head down."""
    made = [sculpted([ball((0, -0.12, 0.30), (0.30, 0.24, 0.36), CLAY, "chitin"), ball((0, -0.08, -0.16), (0.19, 0.15, 0.19), CLAY, "chitin", melt=0.03), *[ball((side * 0.07, -0.19, -0.24), (0.04, 0.04, 0.04), CLAY, "gore", melt=0.005) for side in (-1, 1)]], 0.06, 170, seed=seed)]
    made += [pole([(side * 0.12, -0.06, -0.10 + up * 0.10), (side * (0.42 + 0.06 * abs(up)), -0.26, -0.10 + up * 0.55), (side * 0.80, -0.02, -0.10 + up * 1.05)], [0.045, 0.034, 0.010], "chitin", 4, seed=seed + 3 + index) for index, (side, up) in enumerate((side, up) for side in (-1, 1) for up in (-1.0, -0.35, 0.35, 1.0))]
    return all_moved([part.but(points=part.points * size) for part in made], at, turned((0, 24, 0)))


def beetle_shell() -> Prop:
    """The empty shell of a horned beetle, big enough to shelter three, split down its back."""
    halves = []
    for side in (-1, 1):
        shell = [ball((0, 0, 0), (0.60, 1.02, 0.72), CLAY, "chitin"), ball((0, 0.02, -0.12), (0.50, 0.92, 0.66), CLAY, "pit", cut=True, lined=True), ball((side * 0.10, 0, -0.62), (1.2, 1.5, 0.40), CLAY, "chitin", cut=True)]
        # Ridges along its back.
        shell += [limb([(side * (x + 0.02), -0.80 * reach, 0.50 * high), (side * x, 0, 0.70 * high), (side * (x + 0.02), 0.80 * reach, 0.50 * high)], [0.022, 0.034, 0.022], CLAY, "chitin", melt=0.03) for x, high, reach in ((0.02, 1.02, 1.0), (0.24, 0.93, 0.92), (0.42, 0.72, 0.80))]
        halves += [sculpted(shell, 0.060, 620, (side * 0.46, 0.44, 0.74), turned((0, side * 16, side * -8)), seed=10 + side)]
    parts = halves + [sculpted([ball((0, 0.40, 0.62), (0.26, 0.86, 0.34), CLAY, "meat"), *[ball((0, y, 0.92), (0.16, 0.07, 0.10), CLAY, "meat", melt=0.03) for y in (-0.10, 0.16, 0.42, 0.68, 0.94)]], 0.060, 320, seed=14)]
    fore = [ball((0, -0.68, 0.68), (0.66, 0.40, 0.44), CLAY, "chitin"), ball((0, -1.14, 0.50), (0.34, 0.30, 0.27), CLAY, "chitin", melt=0.04), limb([(0, -1.26, 0.60), (0, -1.70, 0.94), (0, -1.74, 1.32), (0, -1.58, 1.62)], [0.105, 0.085, 0.055, 0.012], CLAY, "chitin", melt=0.05), limb([(0, -1.72, 1.10), (0, -1.90, 1.26), (0, -1.98, 1.44)], [0.055, 0.036, 0.008], CLAY, "chitin", melt=0.02), limb([(0, -0.78, 1.02), (0, -1.02, 1.32), (0, -1.12, 1.56)], [0.105, 0.065, 0.012], CLAY, "chitin", melt=0.04)]
    fore += [ball((side * 0.24, -1.28, 0.55), (0.08, 0.09, 0.09), CLAY, "hollow", cut=True, lined=True) for side in (-1, 1)] + [limb([(side * 0.12, -1.36, 0.36), (side * 0.24, -1.54, 0.30), (side * 0.06, -1.70, 0.28)], [0.055, 0.045, 0.008], CLAY, "horn", melt=0.02) for side in (-1, 1)]
    parts += [sculpted(fore, 0.050, 900, seed=16)]
    for side in (-1, 1):
        for index, (y, ahead) in enumerate(((-0.70, -0.35), (0.0, 0.0), (0.70, 0.40))):
            parts += leg([(side * 0.55, y, 0.42), (side * 1.12, y + ahead * 0.5, 0.70), (side * 1.32, y + ahead * 0.85, 0.24), (side * 1.42, y + ahead, 0.0)], 0.080, 30 + index * 40 + (20 if side > 0 else 0))
    # Somebody has been living in it.
    parts += [remains.skull((0.0, -1.70, 1.02), 0.24, (-6, 0, 0), True, 200, seed=200), *remains.chain([(-0.14, -1.68, 1.00), (0.0, -1.88, 0.94), (0.14, -1.68, 1.00)], 0.05, 201), remains.skull((0.70, -1.10, 0.13), 0.25, (-14, 0, 26), True, 210, "old_bone", 204), *bones([((-0.72, -1.18, 0.03), (-0.40, -1.32, 0.03))], 0.024, 205), pole([(-0.62, -0.10, 1.02), (-0.86, -0.26, 1.42)], [0.022, 0.018], "wood", 5, seed=207), pole([(0.52, 0.60, 1.10), (0.74, 0.62, 1.58)], [0.022, 0.016], "wood", 5, seed=208)]
    return Prop(parts, 1024, mud=0.3, moss=0.25, shade_reach=0.4, stains=(Stain("blood", (0, 0.4, 0.9), (0.2, 0.8, 0.12)),))


def dung_ball() -> Prop:
    """A ball of dung taller than a man, rolled over a battlefield: whoever lay there is in it now, the beetle still pushes."""
    forms = [ball((0, -0.10, 0.97), (0.93, 0.90, 0.93), CLAY, "dung")]
    rng = np.random.default_rng(9)
    for _ in range(30):
        a, b = rng.uniform(0, 6.28), rng.uniform(-0.6, 1.3)
        way = np.array((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)))
        forms.append(ball(tuple(np.array((0, -0.10, 0.97)) + way * 0.82), tuple(np.full(3, rng.uniform(0.13, 0.24))), CLAY, "dung", melt=0.04))
    parts = [sculpted(forms, 0.065, 1000, seed=10)]
    parts += [remains.skull((-0.22, -0.95, 0.72), 0.33, (-4, 0, -10), True, 300, seed=12), arm((-0.52, -0.72, 1.24), (50, -30, -20), 0.52, 13, triangles=240, grip=1.2), *remains.claw((0.22, -0.96, 1.20), 0.24, (60, 0, 10), 0.9, 14), *remains.ribs((0.58, -0.62, 1.04), 0.46, (10, 0, 44), 5, 15), screaming((-0.70, -0.60, 0.88), 0.36, (0, 0, -48), "dung", 17, 220, 0.6)]
    # A sword, and somebody's leg in its red hose and boot.
    parts += [pole([(0.62, -0.80, 2.00), (0.70, -0.88, 2.14), (0.72, -0.90, 2.18)], [0.022, 0.022, 0.034], "lashing", 5, seed=20), beam((0.30, -0.48, 1.42), (0.62, -0.80, 2.00), 0.070, 0.016, "iron", 21, (0.7, -0.7, 0), 0, 0, 0), beam((0.51, -0.64, 1.99), (0.75, -0.94, 2.01), 0.045, 0.035, "old_gold", 22, (0.7, -0.7, 0), cuts=0)]
    parts += [sculpted([limb([(0.52, -0.62, 0.70), (0.82, -0.86, 0.62), (1.02, -1.04, 0.52)], [0.105, 0.085, 0.060], CLAY, "red_cloth"), limb([(0.94, -0.97, 0.56), (1.06, -1.08, 0.50)], [0.080, 0.075], CLAY, "hide", melt=0.02), limb([(1.06, -1.08, 0.50), (1.12, -1.18, 0.60), (1.14, -1.24, 0.68)], [0.070, 0.060, 0.040], CLAY, "hide", melt=0.03)], 0.036, 260, seed=24)]
    parts += bones([((-0.78, 0.10, 1.40), (-1.06, 0.16, 1.62)), ((0.10, 0.30, 1.78), (0.16, 0.42, 2.10)), ((0.80, 0.22, 1.00), (1.12, 0.32, 1.12))], 0.032, 26) + [remains.rag(((-0.12, -0.70, 1.62), (0.22, -0.66, 1.66)), 0.38, "cloth", 30, 6, 5, 0.03, ragged=0.7)]
    beetle = [ball((0.48, 1.00, 0.74), (0.36, 0.30, 0.27), CLAY, "chitin"), ball((0.46, 1.20, 0.44), (0.22, 0.17, 0.17), CLAY, "chitin", melt=0.04), limb([(0.48, 1.24, 0.40), (0.48, 1.34, 0.26)], [0.045, 0.010], CLAY, "horn", melt=0.02)]
    parts += [sculpted(beetle, 0.045, 340, seed=32)]
    for side in (-1, 1):
        parts += leg([(0.48 + side * 0.24, 1.02, 0.80), (0.48 + side * 0.54, 1.00, 1.10), (0.48 + side * 0.34, 0.74, 1.24)], 0.050, 40 + side * 5) + leg([(0.48 + side * 0.20, 1.14, 0.46), (0.48 + side * 0.48, 1.24, 0.42), (0.48 + side * 0.52, 1.30, 0.02)], 0.050, 60 + side * 5)
    return Prop(parts, 1024, mud=0.4, moss=0.25, shade_reach=0.5, stains=(Stain("blood", (0.5, -0.65, 0.75), (0.25, 0.25, 0.2)), Stain("blood", (-0.2, -0.95, 0.9), (0.25, 0.15, 0.25))))


SHAPES = {
    "grim_beetle_shell": beetle_shell,
    "grim_comb_wall": comb_wall,
    "grim_dung_ball": dung_ball,
    "grim_egg_cluster": egg_cluster,
    "grim_giant_fly": giant_fly,
    "grim_hive_mound": hive_mound,
    "grim_larva": larva,
    "grim_web_frame": web_frame,
}
