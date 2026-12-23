"""The graveyard of ships: every vessel that ever set out for Hell by mistake, and some of those that meant to."""
import math
import random

from solids import bar, box, chain, column, lathe, placed, ring, rugged, skull, tapered


def wreck_ribs(m) -> list:
    """The ribs and keel of a ship on its side of the shore, planks still on its lower half."""
    built = [bar("keel", (-2.5, 0, 0.2), (2.0, 0, 0.2), 0.17, m["timber"], 6), bar("stem", (2.0, 0, 0.2), (2.75, 0, 1.9), 0.16, m["timber"], 6, 0.1), bar("stern", (-2.5, 0, 0.2), (-2.75, 0, 1.5), 0.15, m["timber"], 6, 0.1)]
    ribs = (-2.0, -1.35, -0.7, -0.05, 0.6, 1.25, 1.75)
    tops = (1.5, 1.9, 1.35, 2.1, 1.7, 1.95, 1.3)
    for index, (x, top) in enumerate(zip(ribs, tops)):
        wide = 1.15 - 0.16 * abs(index - 2.8) ** 1.35
        for side in (-1, 1):
            tall = top if side > 0 else top * (0.62 if index % 3 == 1 else 0.9)
            built += [bar("rib", (x, 0, 0.2), (x, side * wide * 0.8, 0.55), 0.1, m["dark_wood"], 5), bar("rib", (x, side * wide * 0.78, 0.5), (x, side * wide, tall), 0.095, m["dark_wood"], 5, 0.06)]
    for side in (-1, 1):
        built += [box("plank", (length, 0.08, 0.26), (x, side * y, z), m["wood" if index % 2 else "bark"], (side * -14, 0, 0)) for index, (x, y, z, length) in enumerate(((-0.4, 0.98, 0.62, 3.0), (0.2, 1.06, 0.92, 2.3), (-0.9, 1.12, 1.2, 1.5)))]
    return built + [rugged("silt", (4.6, 2.3, 0.45), (-0.2, 0, 0.0), m["sand"], seed=101, roughness=0.08), rugged("weed", (0.5, 0.2, 0.5), (0.6, -1.0, 0.95), m["leaves"], seed=102)] + skull((-0.6, -0.35, 0.2), 0.36, m, turn=-25)


def fallen_mast(m) -> list:
    """A mast come down across the board with its crow's nest and a torn black sail."""
    built = [bar("mast", (-2.4, 0.3, 0.3), (2.1, -0.1, 0.62), 0.17, m["timber"], 7, 0.11), bar("yard", (-0.5, -1.2, 0.85), (-0.25, 1.45, 0.4), 0.09, m["wood"], 6), placed(lathe("nest", [(0.0, 0.0), (0.42, 0.0), (0.56, 0.6), (0.48, 0.6), (0.36, 0.1), (0.0, 0.1)], m["wood"], 9), (1.35, -0.05, 0.58), (0, 86, -5)), ring("hoop", 0.52, 0.09, (1.8, -0.07, 0.6), m["iron"], (0, 86, -5), 9)]
    built += [tapered("sail", (2.1, 1.5), (0.4, 1.35), 0.55, (-1.35, -0.25, 0.05), m["dis_roof"], (0, 0, 6)), box("fold", (0.16, 1.7, 0.2), (-1.0, -0.3, 0.55), m["dis_roof"], (8, 0, 14)), box("fold", (0.14, 1.5, 0.18), (-1.7, -0.25, 0.42), m["dis_roof"], (6, 0, -8)), box("tear", (0.5, 0.45, 0.07), (-2.3, -0.9, 0.05), m["dis_roof"], (0, 0, 30))]
    built += [box("skull patch", (0.45, 0.4, 0.05), (-1.1, -0.72, 0.52), m["linen"], (24, 12, 6))] + [bar("shroud", (0.75, y, 0.05), (-0.35, y * 0.35, 0.7), 0.03, m["rope"], 4) for y in (-1.1, 1.0)]
    return built + [rugged("stone", (0.8, 0.7, 0.5), (0.6, 0.15, 0.1), m["stone"], seed=103)]


def great_anchor(m) -> list:
    """An anchor taller than two men, standing where it hit the ground, weed on its arms."""
    built = [bar("shank", (0.1, 0, 0.35), (-0.25, 0.1, 3.0), 0.16, m["rust"], 7, 0.13), ring("eye", 0.3, 0.12, (-0.3, 0.1, 3.3), m["iron"], (90, 0, 8), 9), bar("stock", (-1.05, 0.1, 2.55), (0.68, 0.1, 2.78), 0.13, m["timber"], 6)]
    points = [(-1.35, 1.15), (-1.05, 0.6), (-0.5, 0.28), (0.1, 0.18), (0.7, 0.36), (1.2, 0.75), (1.4, 1.3)]
    built += [bar("arm", (x, 0, z), (u, 0, w), 0.16, m["rust"], 6) for (x, z), (u, w) in zip(points, points[1:])]
    built += [placed(tapered("fluke", (0.62, 0.12), (0.08, 0.08), 0.62, (0, 0, 0), m["iron"]), (side * 1.36, 0, 1.0 + (0.12 if side > 0 else 0)), (0, side * 14, 0)) for side in (-1, 1)]
    built += chain("chain", (-0.3, 0.1, 3.2), (-1.0, -0.75, 1.6), m["iron"], 0.26) + chain("chain", (-1.0, -0.75, 1.6), (-0.65, -0.95, 0.1), m["iron"], 0.26)
    return built + [rugged("ground", (2.7, 1.5, 0.6), (0, 0.05, 0.05), m["sand"], seed=104, roughness=0.1)] + [bar("weed", (x, -0.1, z), (x + 0.08, -0.16, z - 0.6), 0.06, m["leaves"], 4, 0.02) for x, z in ((-0.95, 0.9), (0.55, 0.85), (0.8, 0.95), (-0.7, 2.55))]


def siren_prow(m) -> list:
    """A ship's prow broken off and stood on end, its painted siren still singing over the fighters."""
    built = [tapered("prow", (1.9, 1.7), (0.55, 0.8), 2.3, (0, 0.35, 0), m["dark_wood"], (-10, 0, 0))]
    built += [box("plank", (1.95 - z * 0.5, 0.1, 0.1), (0, -0.52 + z * 0.36, z), m["wood"]) for z in (0.3, 0.75, 1.2, 1.65)] + [bar("sprit", (0, 0.5, 2.1), (0, -0.5, 3.6), 0.12, m["timber"], 6, 0.06)]
    built += [placed(lathe("tail", [(0.0, 0.0), (0.12, 0.1), (0.26, 0.7), (0.3, 1.0), (0.22, 1.25), (0.0, 1.3)], m["leaves"], 8), (0, -0.55, 0.75), (14, 0, 0)), box("fin", (0.62, 0.08, 0.25), (0, -0.62, 0.72), m["leaves"], (14, 0, 0))]
    built += [placed(tapered("chest", (0.38, 0.26), (0.5, 0.3), 0.55, (0, 0, 0), m["pale_flesh"]), (0, -0.82, 1.95), (14, 0, 0)), rugged("head", (0.34, 0.34, 0.42), (0, -1.02, 2.72), m["pale_flesh"], seed=5, roughness=0.03), rugged("hair", (0.5, 0.42, 0.55), (0, -0.86, 2.8), m["gold"], seed=6, roughness=0.1), rugged("hair", (0.44, 0.24, 0.9), (0, -0.68, 2.35), m["gold"], seed=7, roughness=0.1), box("mouth", (0.1, 0.05, 0.13), (0, -1.2, 2.6), m["blood"])]
    built += [box("eye", (0.08, 0.05, 0.06), (side * 0.09, -1.18, 2.76), m["pitch"]) for side in (-1, 1)] + [bar("arm", (side * 0.27, -0.92, 2.42), (side * 0.62, -0.62, 2.0), 0.08, m["pale_flesh"], 5) for side in (-1, 1)]
    return built + [rugged("rubble", (2.6, 2.0, 0.5), (0, 0.3, 0.0), m["stone"], seed=105)] + [bar("splinter", (x, 0.6, 1.9), (x * 1.2, 0.75, 2.5), 0.08, m["wood"], 4, 0.02) for x in (-0.28, 0.25)]


def dead_helm(m) -> list:
    """A ship's wheel on a scrap of deck; the helmsman's hands haven't let go."""
    built = [box("deck", (2.0, 1.6, 0.16), (0, 0, 0.18), m["wood"], (0, 4, 6)), *(box("gap", (2.02, 0.05, 0.18), (0, y, 0.18), m["pitch"], (0, 4, 6)) for y in (-0.4, 0.0, 0.4)), tapered("stand", (0.5, 0.6), (0.3, 0.35), 1.2, (0, 0.3, 0.2), m["timber"])]
    middle = (0, -0.05, 1.45)
    built += [ring("wheel", 0.68, 0.13, middle, m["wood"], (90, 0, 0), 12), placed(lathe("hub", [(0.2, 0.0), (0.16, 0.14), (0.0, 0.18)], m["bronze"], 8), (0, -0.08, 1.45), (90, 0, 0)), bar("axle", (0, 0.35, 1.45), (0, -0.05, 1.45), 0.09, m["iron"], 6)]
    for a in range(0, 360, 45):
        c, s = math.cos(math.radians(a + 12)), math.sin(math.radians(a + 12))
        built += [bar("spoke", middle, (0.68 * c, -0.05, 1.45 + 0.68 * s), 0.05, m["wood"], 5), bar("handle", (0.7 * c, -0.05, 1.45 + 0.7 * s), (0.98 * c, -0.05, 1.45 + 0.98 * s), 0.06, m["gold"], 5, 0.045)]
    built += [bar("arm bone", (side * 0.62, -0.12, 1.72), (side * 0.85, -0.3, 1.1), 0.05, m["bone"], 5) for side in (-1, 1)] + [rugged("hand", (0.2, 0.18, 0.18), (side * 0.6, -0.12, 1.75), m["bone"], seed=2) for side in (-1, 1)]
    return built + skull((0.55, -0.55, 0.28), 0.4, m, turn=25, lean=-6) + [column("hat", (0.55, -0.52, 0.64), 0.3, 0.06, m["pitch"], 8), column("hat", (0.55, -0.52, 0.66), 0.17, 0.2, m["pitch"], 7)]


def last_rowboat(m) -> list:
    """A rowing boat run aground, its one passenger a skeleton that rowed all the way."""
    stations = [(-1.55, 0.28, 0.75), (-0.9, 0.55, 0.62), (0.0, 0.66, 0.58), (0.9, 0.5, 0.64), (1.6, 0.05, 0.85)]
    built = [rugged("bottom", (2.7, 0.95, 0.4), (0, 0, 0.15), m["dark_wood"], seed=106, roughness=0.03)]
    for side in (-1, 1):
        for (x, w, z), (u, v, t) in zip(stations, stations[1:]):
            built += [bar("strake", (x, side * w, z), (u, side * v, t), 0.07, m["wood"], 5), bar("strake", (x, side * w * 0.92, z - 0.17), (u, side * v * 0.92, t - 0.17), 0.09, m["dark_wood"], 5), bar("strake", (x, side * w * 0.8, z - 0.34), (u, side * v * 0.8, t - 0.32), 0.1, m["wood"], 5)]
    built += [box("transom", (0.1, 0.55, 0.5), (-1.55, 0, 0.5), m["dark_wood"])] + [box("bench", (0.3, 1.1, 0.07), (x, 0, 0.52), m["wood"]) for x in (-0.55, 0.45)]
    built += [bar("spine", (-0.5, 0, 0.55), (-0.25, 0, 1.25), 0.07, m["bone"], 5)] + [ring("rib", 0.2, 0.06, (-0.42 + index * 0.07, 0, 0.85 + index * 0.14), m["bone"], (0, 18, 0), 7) for index in range(3)] + skull((-0.2, 0, 1.25), 0.42, m, turn=35)
    for side in (-1, 1):
        built += [bar("arm", (-0.28, side * 0.18, 1.18), (0.05, side * 0.4, 0.85), 0.045, m["bone"], 5), bar("forearm", (0.05, side * 0.4, 0.85), (0.35, side * 0.42, 0.88), 0.04, m["bone"], 5), bar("thigh", (-0.5, side * 0.12, 0.6), (0.1, side * 0.16, 0.62), 0.05, m["bone"], 5), bar("oar", (0.4, side * 0.35, 0.9), (0.1, side * 1.45, 0.25), 0.045, m["timber"], 5), box("blade", (0.22, 0.6, 0.06), (0.03, side * 1.62, 0.16), m["wood"], (side * -30, 0, side * 14))]
    return built


def barnacled_rock(m) -> list:
    """A black sea rock crusted with barnacles and weed, a crab holding somebody's hand on top."""
    rng = random.Random(17)
    built = [rugged("rock", (2.3, 1.8, 2.2), (0, 0.1, 0.75), m["basalt"], seed=107, roughness=0.24), rugged("rock", (1.3, 1.1, 1.1), (1.0, -0.2, 0.35), m["basalt"], seed=108)]
    for index in range(11):
        a, z = rng.uniform(-2.9, -0.25), rng.uniform(0.25, 1.2)
        reach = 1.02 - 0.25 * z
        built.append(placed(lathe("barnacle", [(0.15, 0.0), (0.07, 0.16), (0.04, 0.1), (0.0, 0.1)], m["wax" if index % 3 else "linen"], 6), (1.05 * reach * math.cos(a), 0.1 + 0.85 * reach * math.sin(a), z), (78, 0, math.degrees(a) + 90)))
    built += [bar("weed", (x, y, 1.35), (x * 1.35, y - 0.35, 0.4), 0.075, m["leaves"], 4, 0.03) for x, y in ((-0.65, -0.45), (-0.35, -0.6), (0.3, -0.6), (0.6, -0.4))]
    built += [rugged("crab", (0.62, 0.42, 0.3), (0.05, -0.05, 1.95), m["red_cloth"], seed=9, roughness=0.05)] + [bar("claw", (side * 0.28, -0.15, 1.98), (side * 0.52, -0.35, 2.15), 0.06, m["red_cloth"], 5) for side in (-1, 1)] + [rugged("pincer", (0.24, 0.16, 0.24), (side * 0.54, -0.38, 2.22), m["red_cloth"], seed=10, roughness=0.05) for side in (-1, 1)]
    built += [bar("crab leg", (side * 0.25, 0.0 + y, 1.9), (side * 0.55, y, 1.68), 0.035, m["red_cloth"], 4) for side in (-1, 1) for y in (-0.05, 0.1)] + [box("eye", (0.06, 0.05, 0.1), (side * 0.09, -0.24, 2.12), m["bone"]) for side in (-1, 1)]
    return built + [bar("wrist", (0.56, -0.4, 2.28), (0.66, -0.42, 2.62), 0.055, m["pale_flesh"], 5)] + [bar("finger", (0.64, -0.42, 2.6), (0.58 + index * 0.08, -0.43, 2.82), 0.025, m["pale_flesh"], 4) for index in range(3)]


def deck_gun(m) -> list:
    """A ship's gun still on its deck planks, shot stacked beside it, a gull's skeleton on the barrel."""
    built = [box("deck", (2.0, 2.3, 0.14), (0, 0.1, 0.1), m["wood"], (0, 0, 4)), *(box("gap", (0.05, 2.32, 0.16), (x, 0.1, 0.1), m["pitch"], (0, 0, 4)) for x in (-0.5, 0.0, 0.5))]
    built += [box("cheek", (0.14, 1.35, 0.5), (side * 0.32, 0.25, 0.55), m["blood"]) for side in (-1, 1)] + [box("bed", (0.6, 1.3, 0.14), (0, 0.25, 0.4), m["dark_wood"])] + [bar("axle", (-0.55, y, 0.34), (0.55, y, 0.34), 0.06, m["timber"], 5) for y in (-0.2, 0.75)]
    built += [placed(lathe("wheel", [(0.0, 0.0), (0.2, 0.0), (0.2, 0.12), (0.0, 0.12)], m["timber"], 9), (side * 0.5 - (0.12 if side < 0 else 0), y, 0.36), (0, 90, 0)) for side in (-1, 1) for y in (-0.2, 0.75)]
    built += [placed(lathe("barrel", [(0.0, 0.0), (0.27, 0.05), (0.3, 0.4), (0.23, 0.9), (0.19, 1.65), (0.26, 1.72), (0.26, 1.85), (0.13, 1.86), (0.12, 1.7), (0.0, 1.7)], m["bronze"], 10), (0, 0.95, 0.82), (84, 0, 0)), ring("band", 0.27, 0.07, (0, 0.35, 0.87), m["iron"], (84, 0, 0), 10)]
    built += [rugged("shot", (0.26, 0.26, 0.26), at, m["pitch"], seed=1, roughness=0.02) for at in ((0.75, -0.55, 0.28), (0.98, -0.62, 0.28), (0.85, -0.38, 0.28), (0.86, -0.52, 0.48))]
    return built + [rugged("gull", (0.18, 0.34, 0.2), (0, 0.0, 1.28), m["bone"], seed=3), bar("neck", (0, -0.12, 1.32), (0, -0.2, 1.52), 0.035, m["bone"], 4), rugged("gull head", (0.14, 0.16, 0.13), (0, -0.22, 1.56), m["bone"], seed=4), bar("bill", (0, -0.28, 1.55), (0, -0.46, 1.5), 0.035, m["sulphur"], 4, 0.01)] + [bar("wing", (side * 0.06, 0.02, 1.34), (side * 0.42, 0.12, 1.55), 0.03, m["bone"], 4, 0.015) for side in (-1, 1)]


SHAPES = {shape.__name__: shape for shape in (wreck_ribs, fallen_mast, great_anchor, siren_prow, dead_helm, last_rowboat, barnacled_rock, deck_gun)}
