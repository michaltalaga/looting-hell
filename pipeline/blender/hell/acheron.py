"""The banks of the rivers of Hell: black water and boiling blood, the ferryman's boat, piers and reeds."""
import math
import random

from solids import bar, box, chain, lathe, prism, rugged, ship_hull, skull
from parts import placed


def river(m, water: str, seed: int) -> list:
    """A stretch of river four metres long and three wide, to lay end to end: ragged banks, the water low between them."""
    rng = random.Random(seed)
    built = [box("water", (4.0, 2.9, 0.1), (0, 0, 0.05), m[water])]
    for side in (-1, 1):
        x = -1.75
        while x < 1.9:
            long = min(rng.uniform(0.5, 0.95), 2.0 - x)
            built.append(rugged("bank", (long * 1.25, rng.uniform(0.42, 0.62), rng.uniform(0.36, 0.6)), (min(1.62, x + long / 2 - 0.12), side * rng.uniform(1.34, 1.46), 0.06), m["basalt"], seed=seed + len(built)))
            x += long
    return built


def black_river(m) -> list:
    return [*river(m, "black_water", 71), *skull((0.7, 0.3, -0.02), 0.36, m, turn=30, lean=-30), bar("arm", (-0.8, -0.2, 0.0), (-0.72, -0.24, 0.5), 0.06, m["pale_flesh"], 5), box("hand", (0.16, 0.07, 0.2), (-0.7, -0.25, 0.58), m["pale_flesh"], (0, 14, 0))]


def blood_river(m) -> list:
    bones = [bar("rib", (x, 0.1, 0.0), (x + 0.06, -0.12, 0.42), 0.04, m["bone"], 5, 0.02) for x in (-0.4, -0.22, -0.04)]
    return [*river(m, "blood", 79), *bones, *skull((0.9, -0.25, -0.02), 0.34, m, turn=-20, lean=-24)]


def ferry(m) -> list:
    """Charon's boat drawn up on the bank: a long dark hull, a lantern on its sternpost, an oar, coins in the bottom."""
    built = ship_hull(m["dark_wood"], m["wood"], length=4.4, width=1.35, tall=0.62)
    built += [box("bench", (0.3, 1.2, 0.08), (x, 0, 0.62), m["timber"]) for x in (-0.9, 0.35)]
    built += [bar("post", (-2.1, 0, 0.6), (-2.35, 0, 1.9), 0.08, m["timber"]), bar("arm", (-2.35, 0, 1.88), (-1.95, 0, 1.98), 0.05, m["timber"]), box("lantern", (0.24, 0.24, 0.32), (-1.93, 0, 1.68), m["soul"]), box("cap", (0.32, 0.32, 0.07), (-1.93, 0, 1.88), m["iron"])]
    built += [bar("oar", (-1.3, -0.9, 0.05), (0.7, -0.35, 1.15), 0.05, m["wood"], 5), box("blade", (0.6, 0.06, 0.24), (-1.5, -0.95, 0.1), m["wood"], (0, -28, 15))]
    built += [rugged("coins", (0.5, 0.45, 0.2), (1.0, 0.05, 0.56), m["gold"], seed=4, roughness=0.1), *skull((2.0, 0, 0.42), 0.42, m, turn=90)]
    return built


def pier(m) -> list:
    """A crooked landing stage on thick posts, one with a rope, one with a skull."""
    built = [box("plank", (0.4, 1.7, 0.1), (-1.5 + step * 0.44, 0, 0.5 + 0.03 * math.sin(step * 2.4)), m["wood" if step % 3 else "dark_wood"], (0, 0, 4 * math.sin(step * 1.7))) for step in range(8) if step != 5]
    built += [bar("post", (x, side * 0.85, -0.1), (x + 0.04 * side, side * 0.88, tall), 0.1, m["timber"]) for x, side, tall in ((-1.45, -1, 1.15), (-1.45, 1, 0.9), (0.0, -1, 0.7), (0.0, 1, 1.25), (1.5, -1, 1.4), (1.5, 1, 0.8))]
    built += [lathe("rope", [(0.1, 0.92), (0.17, 0.95), (0.17, 1.12), (0.1, 1.15)], m["rope"], 8)]
    built[-1].location = (1.5, -0.86, 0)
    return built + skull((0.02, 0.88, 1.22), 0.36, m, turn=15)


def dead_reeds(m) -> list:
    """Stiff dead reeds with dark heads, thick enough to be seen."""
    rng = random.Random(21)
    built = [rugged("mud", (1.3, 1.0, 0.24), (0, 0, 0.0), m["basalt"], seed=5, roughness=0.12)]
    for step in range(13):
        turn, reach = math.tau * step / 13, rng.uniform(0.08, 0.5)
        x, y = reach * math.cos(turn) * 1.1, reach * math.sin(turn) * 0.8
        tall = rng.uniform(0.9, 1.7)
        top = (x * 1.6, y * 1.5, tall)
        built.append(bar("reed", (x, y, 0.0), top, 0.045, m["thatch"], 5, 0.03))
        if step % 2 == 0:
            built.append(bar("head", top, (top[0] * 1.06, top[1] * 1.06, tall + 0.3), 0.08, m["bark"], 6, 0.05))
    return built


def soul_lantern(m) -> list:
    """A crooked pole with a caged green light hung from its arm, to show the ferry the way."""
    built = [rugged("foot", (0.75, 0.7, 0.4), (0, 0, 0.04), m["basalt"], seed=9), bar("pole", (0, 0, 0), (0.1, 0, 1.4), 0.09, m["timber"]), bar("pole", (0.1, 0, 1.36), (-0.02, 0, 2.7), 0.08, m["timber"]), bar("arm", (-0.02, 0, 2.6), (0.72, 0, 2.86), 0.06, m["timber"])]
    built += [*chain("chain", (0.68, 0, 2.82), (0.68, 0, 2.5), m["iron"]), box("light", (0.3, 0.3, 0.42), (0.68, 0, 2.2), m["soul"]), box("cap", (0.44, 0.44, 0.08), (0.68, 0, 2.46), m["iron"]), box("base", (0.4, 0.4, 0.08), (0.68, 0, 1.96), m["iron"])]
    built += [box("bar", (0.05, 0.05, 0.48), (0.68 + x, y, 2.2), m["iron"]) for x in (-0.17, 0.17) for y in (-0.17, 0.17)]
    return built


def ferry_hut(m) -> list:
    """The ferryman's hut on stilts: crooked planks, a sagging roof, a green light in the window, a hoard of coins below."""
    built = [bar("stilt", (x, y, -0.1), (x * 0.92, y * 0.92, 1.0), 0.13, m["timber"]) for x in (-1.3, 0.0, 1.3) for y in (-1.1, 1.1)]
    built += [box("floor", (3.2, 2.8, 0.16), (0, 0, 1.0), m["dark_wood"]), box("walls", (2.6, 2.2, 1.9), (0, 0.1, 2.0), m["dark_wood"], (0, 0, 2)), box("door", (0.8, 0.1, 1.45), (-0.6, -1.02, 1.8), m["pitch"]), box("window", (0.62, 0.1, 0.6), (0.62, -1.04, 2.15), m["soul"]), *(box("frame", size, (0.62, -1.08, 2.15), m["timber"]) for size in ((0.08, 0.08, 0.7), (0.7, 0.08, 0.08)))]
    built += [placed(prism("roof", 3.3, 3.1, 1.35, 2.92, m["thatch"]), (0, 0.1, 0), (0, 3, 2)), box("stair", (0.9, 0.45, 0.14), (-0.6, -1.6, 0.66), m["wood"]), box("stair", (0.9, 0.45, 0.14), (-0.6, -1.95, 0.3), m["wood"])]
    return built + [rugged("coins", (0.9, 0.7, 0.4), (0.7, -1.2, 0.06), m["gold"], seed=17, roughness=0.12), *skull((-0.6, -1.12, 2.6), 0.4, m)]


SHAPES = {
    "black_river": black_river,
    "blood_river": blood_river,
    "ferry": ferry,
    "pier": pier,
    "dead_reeds": dead_reeds,
    "soul_lantern": soul_lantern,
    "ferry_hut": ferry_hut,
}
