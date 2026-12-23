"""The siege of Dis: what an army that storms Hell leaves on the field."""
import math
import random

from solids import bar, box, disc, lathe, prism, ring, rugged, skull, tapered
from parts import placed


def wheel(m, at: tuple, radius: float) -> list:
    x, y, z = at
    return [disc("wheel", radius, 0.14, at, m["wood"], 12), disc("tyre", radius * 0.78, 0.16, at, m["dark_wood"], 12), bar("hub", (x - 0.14, y, z), (x + 0.14, y, z), radius * 0.22, m["iron"])]


def catapult(m) -> list:
    """A catapult with its arm thrown up, a skull's grin on its crossbeam, a rock in its spoon."""
    built = [box("beam", (0.24, 3.0, 0.26), (side * 0.75, 0, 0.6), m["wood"]) for side in (-1, 1)]
    built += [box("tie", (1.7, 0.22, 0.22), (0, y, 0.6), m["dark_wood"]) for y in (-1.35, 0.2, 1.35)]
    for side in (-1, 1):
        built += [bar("strut", (side * 0.75, -1.0, 0.7), (side * 0.7, 0.1, 2.0), 0.1, m["timber"]), bar("strut", (side * 0.75, 1.0, 0.7), (side * 0.7, 0.1, 2.0), 0.1, m["timber"])]
        for y in (-1.0, 1.0):
            built += wheel(m, (side * 0.98, y, 0.45), 0.45)
    built += [box("cross", (1.9, 0.26, 0.26), (0, 0.1, 2.05), m["wood"]), bar("arm", (0, -0.35, 0.75), (0, 0.75, 2.9), 0.11, m["timber"]), lathe("spoon", [(0.0, 0.0), (0.32, 0.12), (0.38, 0.3), (0.3, 0.3), (0.0, 0.14)], m["iron"], 9)]
    built[-1].location = (0, 0.8, 2.85)
    built += [rugged("rock", (0.5, 0.5, 0.46), (0, 0.82, 3.16), m["cave_stone"], seed=3), lathe("ropes", [(0.0, -0.28), (0.2, -0.28), (0.2, 0.28), (0.0, 0.28)], m["rope"], 8)]
    built[-1].location = (0, -0.3, 0.75)
    built[-1].rotation_euler = (0, math.radians(90), 0)
    return built + skull((0, -0.12, 1.86), 0.42, m)


def palisade(m) -> list:
    """Sharpened logs lashed side by side, to lay end to end."""
    rng = random.Random(7)
    built = [bar("rail", (-2.0, 0.17, z), (2.0, 0.17, z), 0.08, m["timber"]) for z in (0.6, 1.4)]
    for step in range(10):
        x, tall = -1.8 + step * 0.4, rng.uniform(1.75, 2.15)
        built += [bar("log", (x, 0, -0.1), (x, 0, tall), 0.19, m["wood" if step % 3 else "bark"], 7), bar("point", (x, 0, tall), (x, 0, tall + 0.42), 0.19, m["wood"], 7, 0.01)]
    return built + skull((0.2, -0.24, 1.05), 0.36, m, turn=6)


def war_tent(m) -> list:
    """A commander's striped tent with its flap open, a banner on its pole."""
    built = []
    for step in range(12):
        turns = [math.tau * (step + share) / 12 for share in (0, 1)]
        if step in (8, 9):
            continue
        low = [(1.75 * math.cos(turn), 1.75 * math.sin(turn)) for turn in turns]
        middle, turn = ((low[0][0] + low[1][0]) / 2, (low[0][1] + low[1][1]) / 2), sum(turns) / 2
        built.append(box("wall", (0.1, 0.95, 1.4), (middle[0], middle[1], 0.7), m["red_cloth" if step % 2 else "linen"], (0, 0, math.degrees(turn))))
    built += [lathe("inside", [(0.0, 0.0), (1.5, 0.0), (1.5, 1.35), (0.0, 1.35)], m["pitch"], 12), lathe("roof", [(2.0, 1.3), (1.95, 1.42), (0.95, 2.35), (0.12, 3.1), (0.0, 3.1)], m["red_cloth"], 12), lathe("band", [(1.02, 2.32), (1.08, 2.36), (0.78, 2.62), (0.72, 2.56)], m["linen"], 12)]
    built += [bar("pole", (0, 0, 2.9), (0, 0, 4.1), 0.06, m["timber"]), box("banner", (0.95, 0.05, 0.55), (0.5, 0, 3.75), m["gold"], (0, 0, 8)), box("flap", (0.7, 0.08, 1.35), (0.72, -1.72, 0.68), m["linen"], (0, 0, -34))]
    return built + [bar("rope", (1.7 * math.cos(a), 1.7 * math.sin(a), 1.35), (2.4 * math.cos(a), 2.4 * math.sin(a), 0.02), 0.035, m["rope"], 4) for a in (0.1, 1.2, 2.2, 3.1)]


def siege_tower(m) -> list:
    """A tower of raw planks on wheels, hides nailed to its front, a drawbridge half down."""
    built = [tapered("body", (2.5, 2.5), (1.9, 1.9), 4.6, (0, 0, 0.45), m["wood"])]
    for z, wide in ((0.75, 2.6), (2.1, 2.42), (3.4, 2.26), (4.95, 2.1)):
        built += [box("band", (wide, 0.12, 0.2), (0, side * wide / 2, z), m["dark_wood"]) for side in (-1, 1)] + [box("band", (0.12, wide, 0.2), (side * wide / 2, 0, z), m["dark_wood"]) for side in (-1, 1)]
    built += [box("hide", (0.95, 0.1, 1.1), (x, -1.2 + z * 0.065, z), m["red_cloth"], (4, 0, turn)) for x, z, turn in ((-0.5, 1.4, 4), (0.5, 1.55, -5))]
    built += [box("doorway", (1.1, 0.14, 1.1), (0, -1.04, 4.2), m["pitch"]), box("bridge", (1.15, 1.3, 0.12), (0, -1.6, 3.95), m["wood"], (28, 0, 0)), *(bar("rope", (side * 0.52, -1.0, 4.85), (side * 0.52, -2.1, 3.72), 0.04, m["rope"], 4) for side in (-1, 1))]
    for x, y in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        built += wheel(m, (x * 1.32, y * 0.8, 0.5), 0.5)
        built.append(box("merlon", (0.5, 0.5, 0.55), (x * 0.74, y * 0.74, 5.3), m["wood"]))
    return built + skull((0, -1.16, 2.75), 0.6, m, horns=True)


def powder_kegs(m) -> list:
    """Kegs of black powder, one split open."""
    keg = [(0.0, 0.0), (0.24, 0.0), (0.31, 0.32), (0.24, 0.64), (0.0, 0.64)]
    built = []
    for x, y, z in ((-0.36, 0.1, 0.0), (0.32, 0.16, 0.0), (-0.02, 0.16, 0.64)):
        built += [lathe("keg", keg, m["wood"], 10), lathe("hoop", [(0.285, 0.14), (0.31, 0.14), (0.32, 0.22), (0.29, 0.22)], m["iron"], 10), lathe("hoop", [(0.29, 0.42), (0.32, 0.42), (0.31, 0.5), (0.285, 0.5)], m["iron"], 10)]
        for obj in built[-3:]:
            obj.location = (x, y, z)
    built += [placed(lathe("keg", keg, m["wood"], 10), (0.1, -0.55, 0.3), (0, 90, 25)), rugged("powder", (0.7, 0.5, 0.2), (0.85, -0.3, 0.02), m["pitch"], seed=5, roughness=0.12), box("mark", (0.3, 0.03, 0.3), (-0.36, -0.2, 0.33), m["red_cloth"])]
    return built


def battering_ram(m) -> list:
    """A ram with a horned iron head, hung under a peaked shelter on wheels."""
    built = [bar("post", (x, y, 0.45), (x * 0.9, y, 1.9), 0.1, m["timber"]) for x in (-0.8, 0.8) for y in (-1.2, 1.2)]
    built += [box("sill", (0.2, 3.0, 0.2), (side * 0.8, 0, 0.5), m["wood"]) for side in (-1, 1)] + [placed(prism("roof", 3.2, 2.2, 0.8, 1.85, m["dark_wood"]), (0, 0, 0), (0, 0, 90))]
    for side in (-1, 1):
        for y in (-0.95, 0.95):
            built += wheel(m, (side * 1.0, y, 0.42), 0.42)
    built += [bar("log", (0, 1.4, 1.05), (0, -1.75, 1.05), 0.21, m["bark"], 8), bar("head", (0, -1.6, 1.05), (0, -2.1, 1.05), 0.33, m["iron"], 8, 0.22), *(bar("horn", (side * 0.2, -1.85, 1.2), (side * 0.6, -2.15, 1.55), 0.1, m["iron"], 6, 0.03) for side in (-1, 1))]
    built += [bar("rope", (side * 0.05, y, 1.05), (side * 0.6, y, 1.85), 0.045, m["rope"], 4) for side in (-1, 1) for y in (-0.8, 0.8)]
    return built


def spear_rack(m) -> list:
    """Halberds and spears leaning in a rack, a shield at its foot."""
    built = [bar("leg", (side * 1.0, y, 0), (side * 1.0, 0, 1.3), 0.07, m["timber"]) for side in (-1, 1) for y in (-0.4, 0.4)] + [bar("rail", (-1.1, 0, 1.28), (1.1, 0, 1.28), 0.07, m["timber"])]
    for step, x in enumerate((-0.75, -0.35, 0.05, 0.45, 0.8)):
        top = (x + 0.05, 0.28, 2.5 - 0.12 * (step % 2))
        built += [bar("shaft", (x, -0.45, 0.0), top, 0.045, m["wood"], 5), bar("head", top, (top[0], top[1] + 0.06, top[2] + 0.42), 0.1, m["iron"], 4, 0.01)]
        if step % 2:
            built.append(box("axe", (0.34, 0.06, 0.34), (top[0] + 0.17, top[1] - 0.03, top[2] - 0.05), m["iron"]))
    return built + [placed(lathe("shield", [(0.0, 0.0), (0.42, 0.0), (0.36, 0.08), (0.0, 0.14)], m["red_cloth"], 12), (-0.25, -0.5, 0.42), (72, 0, 0)), placed(ring("rim", 0.42, 0.08, (0, 0, 0), m["iron"]), (-0.25, -0.5, 0.42), (72, 0, 0)), placed(lathe("boss", [(0.0, 0.1), (0.13, 0.1), (0.0, 0.24)], m["iron"], 8), (-0.25, -0.5, 0.42), (72, 0, 0))]


SHAPES = {
    "catapult": catapult,
    "palisade": palisade,
    "war_tent": war_tent,
    "siege_tower": siege_tower,
    "powder_kegs": powder_kegs,
    "battering_ram": battering_ram,
    "spear_rack": spear_rack,
}
