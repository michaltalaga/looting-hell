"""The marsh of Styx, where the angry fight in the mud and the sullen lie under it."""
import math
import random

from solids import bar, box, lathe, placed, rugged, skull, tapered


def bog_pool(m) -> list:
    """A pool of black water with rotten leaves on it, two drowned faces under the surface."""
    built = [lathe("water", [(0.0, 0.07), (1.35, 0.07), (1.45, 0.0)], m["black_water"], 13)]
    built += [rugged("bank", (0.7, 0.5, 0.3), (1.42 * math.cos(math.tau * index / 12), 1.42 * math.sin(math.tau * index / 12), 0.03), m["bog"], seed=70 + index, roughness=0.18) for index in range(12)]
    built += [lathe("pad", [(0.0, 0.1), (size, 0.1), (size, 0.08)], m["leaves"], 8) for size in (0.26, 0.2, 0.3)]
    for pad, at in zip(built[-3:], ((-0.65, 0.4), (0.3, 0.75), (0.75, -0.55))):
        pad.location = (*at, 0)
    for x, y in ((-0.35, -0.35), (0.4, 0.05)):
        built += [rugged("face", (0.42, 0.5, 0.22), (x, y, 0.06), m["pale_flesh"], seed=3, roughness=0.04), *(box("eye", (0.09, 0.08, 0.08), (x + side * 0.1, y + 0.06, 0.15), m["pitch"]) for side in (-1, 1)), box("mouth", (0.14, 0.12, 0.08), (x, y - 0.13, 0.14), m["pitch"])]
    return built


def drowning_man(m) -> list:
    """The angry, still fighting: two arms and a shouting head out of the mud, one fist closed."""
    built = [lathe("mud", [(0.0, 0.16), (0.7, 0.12), (0.95, 0.0)], m["bog"], 11), rugged("chest", (0.72, 0.46, 0.5), (0, 0.05, 0.18), m["pale_flesh"], seed=5, roughness=0.06), rugged("head", (0.36, 0.38, 0.46), (0, -0.05, 0.66), m["pale_flesh"], seed=6, roughness=0.05), box("mouth", (0.15, 0.1, 0.15), (0, -0.23, 0.58), m["pitch"]), rugged("hair", (0.4, 0.38, 0.26), (0, 0.04, 0.84), m["bark"], seed=7, roughness=0.14)]
    built += [box("eye", (0.07, 0.06, 0.06), (side * 0.09, -0.23, 0.74), m["pitch"]) for side in (-1, 1)]
    built += [bar("arm", (-0.32, 0.05, 0.32), (-0.62, -0.05, 0.75), 0.1, m["pale_flesh"], 6), bar("arm", (-0.62, -0.05, 0.75), (-0.5, -0.12, 1.32), 0.085, m["pale_flesh"], 6), rugged("fist", (0.22, 0.22, 0.24), (-0.49, -0.12, 1.4), m["pale_flesh"], seed=8, roughness=0.05)]
    built += [bar("arm", (0.32, 0.05, 0.32), (0.66, -0.12, 0.6), 0.1, m["pale_flesh"], 6), bar("arm", (0.66, -0.12, 0.6), (0.82, -0.3, 1.05), 0.08, m["pale_flesh"], 6), *(bar("finger", (0.82 + (index - 1) * 0.05, -0.3, 1.02), (0.85 + (index - 1) * 0.13, -0.34, 1.28), 0.035, m["pale_flesh"], 4) for index in range(3))]
    return built


def root_arch(m) -> list:
    """The roots of a tree long gone, tall enough to walk under, moss hanging from them."""
    built = []
    for start, bend, end, thick in (((-1.5, 0.2, 0.0), (-1.1, 0.0, 1.7), (0.0, 0.0, 2.35), 0.2), ((1.45, -0.2, 0.0), (1.15, 0.05, 1.6), (0.0, 0.0, 2.35), 0.22), ((0.35, 1.2, 0.0), (0.3, 0.75, 1.5), (0.0, 0.05, 2.3), 0.16), ((-0.55, -1.0, 0.0), (-0.45, -0.7, 1.45), (-0.1, 0.0, 2.25), 0.13)):
        built += [bar("root", start, bend, thick, m["bark"], 7, thick * 0.85), bar("root", bend, end, thick * 0.9, m["bark"], 7, thick * 0.7), rugged("knee", (thick * 2.3,) * 3, bend, m["bark"], seed=9, roughness=0.12)]
    built += [rugged("crown", (0.8, 0.7, 0.6), (0, 0, 2.4), m["bark"], seed=10, roughness=0.2)] + [box("moss", (0.16, 0.06, drop), (x, -0.05, top - drop / 2), m["leaves"]) for x, top, drop in ((-0.8, 1.95, 0.6), (-0.45, 2.15, 0.4), (0.4, 2.15, 0.7), (0.8, 1.9, 0.45))]
    return built + [bar("branch", (0.1, 0, 2.6), (0.5, -0.1, 3.2), 0.1, m["bark"], 5, 0.03), bar("branch", (-0.1, 0, 2.6), (-0.4, 0.1, 3.05), 0.09, m["bark"], 5, 0.02)]


def sunken_idol(m) -> list:
    """A giant stone head sunk to the lip in the marsh, weeds in its crown, its eyes faintly alight."""
    built = [lathe("mud", [(0.0, 0.12), (1.5, 0.1), (1.75, 0.0)], m["bog"], 12), tapered("head", (1.7, 1.5), (1.45, 1.35), 1.55, (0, 0.05, 0.0), m["stone"], (0, 7, 0)), rugged("brow", (1.75, 0.5, 0.42), (0.14, -0.62, 1.3), m["stone"], seed=12, roughness=0.06), tapered("nose", (0.42, 0.42), (0.24, 0.2), 0.68, (0.08, -0.78, 0.52), m["stone"], (0, 7, 0))]
    built += [box("eye", (0.4, 0.14, 0.2), (0.1 + side * 0.42, -0.7, 1.05 - side * 0.05), m["soul"], (0, 7, 0)) for side in (-1, 1)] + [box("lip", (0.85, 0.18, 0.16), (0.04, -0.74, 0.36), m["cave_stone"], (0, 7, 0))]
    built += [box("crown", (0.3, 0.3, 0.55), (0.2 + x, y, 1.72 - x * 0.12), m["cave_stone"], (0, 7, 0)) for x, y in ((-0.62, -0.5), (0.0, -0.58), (0.62, -0.5), (-0.62, 0.5), (0.62, 0.5))]
    return built + [box("moss", (0.7, 0.5, 0.12), (0.5, 0.0, 1.62), m["leaves"], (0, 7, 0)), box("moss", (0.2, 0.08, 0.6), (-0.6, -0.68, 1.2), m["leaves"], (0, 7, 0)), box("moss", (0.18, 0.08, 0.45), (0.98, -0.62, 1.15), m["leaves"], (0, 7, 0))]


def bog_fungus(m) -> list:
    """Shelves of pale fungus on a rotten trunk, spores glowing under the caps."""
    built = [lathe("trunk", [(0.55, 0.0), (0.42, 0.4), (0.36, 1.6), (0.3, 1.9), (0.0, 1.75)], m["bark"], 9)]
    for a, z, size in ((-80, 0.55, 0.5), (-130, 0.95, 0.42), (-40, 1.2, 0.46), (-100, 1.55, 0.36), (20, 0.8, 0.4), (170, 0.6, 0.4)):
        x, y = 0.4 * math.cos(math.radians(a)), 0.4 * math.sin(math.radians(a))
        built += [placed(lathe("cap", [(0.3, 0.0), (0.5, 0.05), (0.36, 0.2), (0.0, 0.26)], m["pale_flesh"], 9), (x, y, z), (0, 0, 0), (size * 1.6, size * 1.6, size * 1.4)), placed(lathe("gills", [(0.0, -0.03), (0.42, -0.03), (0.3, 0.02)], m["soul"], 9), (x, y, z), (0, 0, 0), (size * 1.6, size * 1.6, size))]
    return built + [lathe("mud", [(0.0, 0.1), (0.7, 0.08), (0.9, 0.0)], m["bog"], 9)]


def stone_toad(m) -> list:
    """A toad as big as an ox cut from mossy stone, its mouth an altar for offerings."""
    built = [rugged("body", (1.9, 2.0, 1.6), (0, 0.3, 0.62), m["stone"], seed=13, roughness=0.07), rugged("jaw", (1.7, 0.9, 0.5), (0, -0.62, 0.42), m["stone"], seed=14, roughness=0.05), box("mouth", (1.35, 0.3, 0.24), (0, -0.92, 0.72), m["pitch"]), rugged("snout", (1.65, 0.9, 0.46), (0, -0.6, 1.02), m["stone"], seed=15, roughness=0.05)]
    built += [rugged("eye", (0.46, 0.46, 0.46), (side * 0.52, -0.45, 1.4), m["stone"], seed=16, roughness=0.04) for side in (-1, 1)] + [box("pupil", (0.22, 0.1, 0.14), (side * 0.54, -0.68, 1.42), m["sulphur"]) for side in (-1, 1)]
    built += [rugged("foot", (0.55, 0.85, 0.3), (side * 0.92, -0.75, 0.1), m["stone"], seed=17, roughness=0.1) for side in (-1, 1)] + [rugged("thigh", (0.6, 1.0, 0.9), (side * 0.98, 0.65, 0.45), m["stone"], seed=18, roughness=0.08) for side in (-1, 1)]
    return built + [rugged("moss", (1.1, 1.0, 0.3), (0.1, 0.5, 1.32), m["leaves"], seed=19, roughness=0.14), rugged("coin", (0.5, 0.2, 0.14), (0, -1.0, 0.64), m["gold"], seed=20, roughness=0.1)]


def boardwalk(m) -> list:
    """Four metres of planks on piles over the mud, some missing, to lay end to end."""
    rng = random.Random(5)
    built = [box("beam", (4.0, 0.14, 0.14), (0, side * 0.55, 0.3), m["dark_wood"]) for side in (-1, 1)] + [bar("pile", (x, side * 0.62, 0.0), (x, side * 0.62, 0.62), 0.09, m["timber"], 6) for x in (-1.7, 0.1, 1.6) for side in (-1, 1)]
    return built + [box("plank", (0.34, rng.uniform(1.25, 1.5), 0.09), (-1.8 + index * 0.4, rng.uniform(-0.05, 0.05), 0.42), m["wood"], (0, 0, rng.uniform(-6, 6))) for index in range(10) if index not in (3, 7)]


def marsh_tomb(m) -> list:
    """A tower-shaped shrine leaning in the mud, a lamp for the ferryman burning on its top."""
    built = [lathe("mud", [(0.0, 0.14), (1.0, 0.1), (1.25, 0.0)], m["bog"], 11), tapered("shaft", (1.05, 1.05), (0.8, 0.8), 2.2, (0, 0, 0.0), m["cave_stone"], (0, 6, 0)), box("ledge", (1.05, 1.05, 0.16), (0.23, 0, 2.2), m["stone"], (0, 6, 0)), box("lamp", (0.52, 0.52, 0.5), (0.27, 0, 2.55), m["lit_window"], (0, 6, 0)), tapered("cap", (0.95, 0.95), (0.1, 0.1), 0.6, (0.3, 0, 2.8), m["dis_roof"], (0, 6, 0))]
    built += [box("post", (0.12, 0.12, 0.56), (0.27 + sx * 0.32, sy * 0.32, 2.55 - sx * 0.03), m["cave_stone"], (0, 6, 0)) for sx in (-1, 1) for sy in (-1, 1)]
    return built + [box("niche", (0.44, 0.1, 0.62), (0.13, -0.47, 1.2), m["pitch"], (0, 6, 0)), *skull((0.12, -0.44, 0.92), 0.3, m), box("moss", (0.5, 0.08, 0.3), (-0.12, -0.5, 0.45), m["leaves"], (0, 6, 0))]


SHAPES = {
    "bog_pool": bog_pool,
    "drowning_man": drowning_man,
    "root_arch": root_arch,
    "sunken_idol": sunken_idol,
    "bog_fungus": bog_fungus,
    "stone_toad": stone_toad,
    "boardwalk": boardwalk,
    "marsh_tomb": marsh_tomb,
}
