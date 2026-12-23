"""The hive of the Lord of the Flies: wax, eggs and shells, all of it warm."""
import math
import random

from solids import bar, box, column, lathe, placed, ring, rugged, skull, tapered


def hive_mound(m) -> list:
    """A mound the flies built, three men tall, leaning, its holes glowing like windows."""
    built = [rugged("foot", (3.4, 3.1, 1.6), (0, 0, 0.3), m["bark"], seed=51, roughness=0.14), rugged("belly", (2.5, 2.3, 2.6), (0.05, 0.05, 1.6), m["sandstone"], seed=52, roughness=0.12), rugged("neck", (1.7, 1.6, 2.2), (0.2, 0.1, 3.0), m["bark"], seed=53, roughness=0.14), rugged("tip", (0.9, 0.9, 1.5), (0.4, 0.15, 4.1), m["sandstone"], seed=54, roughness=0.12), rugged("spur", (0.95, 0.9, 2.2), (-1.15, 0.1, 1.5), m["bark"], seed=55, roughness=0.14)]
    for x, y, z, size in ((-0.1, -1.24, 1.35, 0.55), (0.62, -1.02, 1.95, 0.36), (-0.45, -1.02, 2.2, 0.32), (0.25, -0.76, 3.0, 0.4), (-1.15, -0.42, 2.0, 0.26), (0.5, -0.32, 3.95, 0.24), (0.95, -1.12, 0.85, 0.3)):
        built += [placed(ring("lip", size * 0.62, size * 0.36, (0, 0, 0), m["old_bone"], segments=7), (x, y, z), (90, 0, x * 25)), placed(lathe("glow", [(size * 0.55, 0.0), (size * 0.5, 0.06), (0.0, 0.07)], m["lit_window"], 7), (x, y + 0.04, z), (90, 0, x * 25))]
    return built


def comb_wall(m) -> list:
    """A length of honeycomb as tall as a man, some cells sealed, some lit, one with somebody in it."""
    built = [box("back", (3.3, 0.35, 1.95), (0, 0.1, 1.0), m["bark"])]
    lit = {(0, 2), (2, 1), (4, 3), (6, 0)}
    sealed = {(1, 0), (3, 2), (5, 1), (6, 3), (0, 0), (4, 0)}
    for col in range(7):
        for row in range(4 if col % 2 == 0 else 3):
            x, z = (col - 3) * 0.47, 0.32 + row * 0.53 + (0.265 if col % 2 else 0)
            built.append(ring("cell", 0.25, 0.09, (x, -0.16, z), m["sulphur"], (90, 0, 0), 6))
            if (col, row) in lit:
                built.append(box("honey", (0.36, 0.06, 0.36), (x, -0.1, z), m["lit_window"]))
            elif (col, row) in sealed:
                built.append(placed(lathe("lid", [(0.22, 0.0), (0.16, 0.1), (0.0, 0.14)], m["wax"], 6), (x, -0.12, z), (90, 0, 0)))
            else:
                built.append(box("hole", (0.36, 0.06, 0.36), (x, -0.08, z), m["pitch"]))
    return built + skull((0.47, -0.14, 0.95), 0.4, m) + [rugged("drip", (0.3, 0.3, 0.6), (x, -0.12, 0.1), m["sulphur"], seed=5) for x in (-1.2, 0.25, 1.35)] + [rugged("top", (1.3, 0.5, 0.45), (x, 0.08, 1.98), m["bark"], seed=61) for x in (-1.05, 0.05, 1.1)]


def giant_fly(m) -> list:
    """A fly the size of a calf, rubbing its front legs, with red lamps for eyes."""
    built = [rugged("body", (0.95, 1.0, 0.85), (0, 0.15, 0.95), m["dis_roof"], seed=21, roughness=0.06), placed(lathe("tail", [(0.0, 0.0), (0.42, 0.15), (0.48, 0.55), (0.28, 1.05), (0.0, 1.2)], m["obsidian"], 9), (0, 0.4, 1.0), (-105, 0, 0)), rugged("head", (0.6, 0.45, 0.55), (0, -0.5, 1.0), m["pitch"], seed=22, roughness=0.05), bar("trunk", (0, -0.65, 0.85), (0, -0.85, 0.42), 0.08, m["flesh"], 6, 0.12)]
    built += [ring("band", 0.47, 0.09, (0, 0.4 + 0.95 * reach, 1.0 - 0.26 * reach), m["sulphur"], (-105, 0, 0), 9) for reach in (0.35, 0.62)]
    for side in (-1, 1):
        built += [rugged("eye", (0.4, 0.4, 0.48), (side * 0.28, -0.6, 1.1), m["red_window"], seed=3, roughness=0.02), placed(tapered("wing", (0.28, 0.04), (0.75, 0.04), 1.5, (0, 0, 0), m["ice"]), (side * 0.3, 0.15, 1.35), (-72, side * 14, side * -32))]
        for y, reach, front in ((-0.3, 0.55, -0.55), (0.2, 0.95, 0.1), (0.6, 0.85, 0.7)):
            knee = (side * (0.4 + reach * 0.55), y + (front - y) * 0.4, 1.12)
            built += [bar("thigh", (side * 0.32, y, 0.85), knee, 0.065, m["pitch"], 5), bar("shin", knee, (side * (0.35 + reach), front - 0.12, 0.0), 0.05, m["pitch"], 5, 0.03)]
    return built


def larva(m) -> list:
    """A white grub as long as a man, curled on its side in its own slime."""
    built = [placed(lathe("slime", [(0.0, 0.0), (1.25, 0.0), (1.1, 0.06), (0.0, 0.08)], m["sulphur"], 11), (0, 0, 0), (0, 0, 0), (1, 0.75, 1))]
    for index in range(8):
        a = math.radians(200 - index * 27)
        size = (0.42, 0.56, 0.66, 0.72, 0.74, 0.7, 0.62, 0.5)[index]
        built += [rugged("ring", (size, size, size * 0.95), (0.78 * math.cos(a), 0.6 * math.sin(a) - 0.05, size * 0.42), m["wax" if index % 2 else "linen"], seed=70 + index, roughness=0.04)]
    head = (0.78 * math.cos(math.radians(-16)), 0.6 * math.sin(math.radians(-16)) - 0.3, 0.32)
    built += [rugged("head", (0.42, 0.42, 0.4), head, m["rust"], seed=79, roughness=0.05)] + [bar("jaw", (head[0] + side * 0.1, head[1] - 0.15, head[2] - 0.04), (head[0] + side * 0.04, head[1] - 0.4, head[2] - 0.08), 0.05, m["pitch"], 4, 0.01) for side in (-1, 1)]
    return built + [box("eye", (0.08, 0.05, 0.08), (head[0] + side * 0.12, head[1] - 0.2, head[2] + 0.08), m["pitch"]) for side in (-1, 1)]


def egg_cluster(m) -> list:
    """A clutch of eggs to the height of a man's chest, the ripe ones lit from inside."""
    rng = random.Random(41)
    built = [rugged("nest", (2.0, 1.7, 0.5), (0, 0, 0.1), m["bark"], seed=42)]
    spots = [(-0.6, -0.4, 0.2), (0.0, -0.58, 0.2), (0.62, -0.38, 0.2), (-0.72, 0.25, 0.2), (0.72, 0.25, 0.2), (0.0, 0.5, 0.2), (-0.32, -0.12, 0.62), (0.34, -0.1, 0.62), (0.0, 0.25, 0.65), (0.02, 0.0, 1.05)]
    for index, (x, y, z) in enumerate(spots):
        ripe = index in (1, 6, 9)
        built.append(placed(lathe("egg", [(0.0, 0.0), (0.24, 0.1), (0.31, 0.32), (0.22, 0.58), (0.0, 0.7)], m["lit_window" if ripe else "wax"], 8), (x, y, z - 0.08), (rng.uniform(-14, 14), rng.uniform(-14, 14), 0)))
        if ripe:
            built.append(rugged("grub", (0.2, 0.1, 0.34), (x, y - 0.29, z + 0.24), m["rust"], seed=2))
    return built + [bar("strand", (sx * 0.95, sy * 0.75, 0.05), (sx * 0.35, sy * 0.25, 0.95), 0.045, m["sulphur"], 4) for sx in (-1, 1) for sy in (-1, 1)]


def web_frame(m) -> list:
    """A web between two dead trees, wide as a cart, somebody wrapped up in the middle of it."""
    built = [bar("trunk", (side * 1.5, 0.05, 0), (side * 1.3, 0, 3.1), 0.17, m["bark"], 6, 0.07) for side in (-1, 1)] + [bar("branch", (side * 1.4, 0, 2.4), (side * 0.75, 0.05, 3.2), 0.07, m["bark"], 5, 0.02) for side in (-1, 1)]
    middle = (0.0, 0.0, 1.65)
    spokes = [(-1.4, 0.4), (-1.4, 1.65), (-1.3, 2.9), (0.0, 3.05), (1.3, 2.9), (1.4, 1.65), (1.4, 0.4), (0.0, 0.12)]
    built += [bar("thread", middle, (x, 0, z), 0.028, m["linen"], 3) for x, z in spokes]
    for share in (0.35, 0.62, 0.88):
        points = [(x * share, 0, middle[2] + (z - middle[2]) * share) for x, z in spokes]
        built += [bar("thread", start, end, 0.024, m["linen"], 3) for start, end in zip(points, points[1:] + points[:1])]
    built += [placed(lathe("cocoon", [(0.0, 0.0), (0.2, 0.12), (0.33, 0.7), (0.26, 1.2), (0.0, 1.35)], m["linen"], 8), (0, -0.12, 0.95), (0, 6, 0))] + [ring("wrap", 0.31, 0.07, (0.03, -0.12, z), m["wax"], (0, 6 + z * 4, 0), 8) for z in (1.3, 1.62, 1.9)]
    return built + skull((0.12, -0.3, 2.1), 0.36, m, lean=8)


def beetle_shell(m) -> list:
    """The empty shell of a horned beetle, big enough to shelter three, split down its back."""
    built = [placed(lathe("half", [(0.0, -1.15), (0.55, -0.95), (0.85, -0.3), (0.8, 0.35), (0.45, 0.95), (0.0, 1.05)], m["obsidian"], 10), (side * 0.32, 0.35, 0.55), (90, side * 16, side * 7), (0.72, 1.0, 1.0)) for side in (-1, 1)]
    built += [rugged("inside", (0.55, 1.7, 0.8), (0, 0.35, 0.75), m["flesh"], seed=81), rugged("shoulders", (1.35, 0.75, 0.95), (0, -0.7, 0.6), m["dis_roof"], seed=82, roughness=0.06), rugged("head", (0.7, 0.55, 0.55), (0, -1.15, 0.45), m["pitch"], seed=83, roughness=0.05)]
    built += [bar("horn", (0, -1.2, 0.6), (0, -1.75, 1.05), 0.13, m["pitch"], 6, 0.1), bar("horn", (0, -1.72, 1.0), (0, -1.6, 1.65), 0.1, m["pitch"], 6, 0.03), bar("fork", (0, -1.72, 1.1), (0.0, -2.0, 1.4), 0.06, m["pitch"], 5, 0.02), bar("horn", (0, -0.75, 1.0), (0, -1.15, 1.6), 0.11, m["pitch"], 6, 0.03)]
    for side in (-1, 1):
        built += [box("spot", (0.3, 0.34, 0.06), (side * 0.55, y, 1.16), m["gold"], (0, side * 30, side * 10)) for y in (0.05, 0.65)]
        for y, ahead in ((-0.7, -0.35), (0.0, 0.0), (0.7, 0.4)):
            knee = (side * 1.15, y + ahead * 0.5, 0.62)
            built += [bar("thigh", (side * 0.6, y, 0.4), knee, 0.075, m["pitch"], 5), bar("shin", knee, (side * 1.4, y + ahead, 0.0), 0.055, m["pitch"], 5, 0.03)]
    return built


def dung_ball(m) -> list:
    """A ball of dung taller than a man, rolled over a battlefield: bones, a sword and a boot stick out of it, the beetle behind."""
    built = [rugged("ball", (1.9, 1.85, 1.9), (0, -0.1, 0.95), m["bark"], seed=91, roughness=0.07)]
    built += [bar("bone", (-0.5, -0.75, 1.15), (-1.0, -1.15, 1.45), 0.06, m["bone"], 5), rugged("knob", (0.18, 0.18, 0.18), (-1.0, -1.15, 1.47), m["bone"], seed=1, roughness=0.05), bar("sword", (0.35, -0.55, 1.45), (0.75, -0.95, 2.25), 0.055, m["iron"], 4, 0.05), box("guard", (0.36, 0.08, 0.08), (0.64, -0.84, 2.0), m["gold"], (0, 30, 0)), bar("leg", (0.6, -0.75, 0.65), (0.98, -1.05, 0.5), 0.12, m["red_cloth"], 6), box("boot", (0.2, 0.42, 0.18), (1.05, -1.15, 0.52), m["timber"], (0, 0, 35))]
    built += skull((-0.2, -0.93, 0.7), 0.42, m, lean=-8, turn=-10) + [rugged("beetle", (0.75, 0.6, 0.5), (0.5, 1.05, 0.75), m["obsidian"], seed=92, roughness=0.05), rugged("beetle head", (0.4, 0.35, 0.3), (0.45, 1.2, 0.4), m["pitch"], seed=93, roughness=0.05)]
    return built + [bar("leg", (0.5 + side * 0.25, 1.05, 0.7), (0.5 + side * 0.62, 0.85, 1.2 if ahead else 0.1), 0.05, m["pitch"], 4, 0.03) for side in (-1, 1) for ahead in (0, 1)]


SHAPES = {shape.__name__: shape for shape in (hive_mound, comb_wall, giant_fly, larva, egg_cluster, web_frame, beetle_shell, dung_ball)}
