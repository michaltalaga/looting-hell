"""The springs and the banks of the rivers of Hell: black water and boiling blood, the ferryman's boat, piers and reeds."""
import math
import random

from solids import bar, box, chain, lathe, prism, rugged, ship_hull, skull
from parts import placed


def river(m, seed: int) -> list:
    """The banks of a stretch of river four metres long and three wide, to lay end to end: rocks of every size, some lying in the water. The game draws the water itself, moving (a prop's `liquid`)."""
    rng = random.Random(seed)
    built = []
    for side in (-1, 1):
        # Rocks lie in heaps, a big one with smaller ones round it, with bare bank between, so it doesn't look like a kerb.
        for middle in rng.sample((-1.55, -0.75, 0.1, 0.9, 1.6), 3 if side == 1 else 2):
            wide = rng.uniform(0.4, 1.05)
            at = (max(wide / 2 - 2.0, min(2.0 - wide / 2, middle + rng.uniform(-0.25, 0.25))), side * rng.uniform(1.25, 1.5))
            built.append(rugged("bank", (wide, wide * rng.uniform(0.55, 0.85), wide * rng.uniform(0.4, 0.75)), (*at, 0.0), m["basalt"], seed=seed + len(built)))
            for _ in range(rng.randint(1, 4)):
                turn, small = rng.uniform(0, math.tau), wide * rng.uniform(0.2, 0.45)
                out = wide * rng.uniform(0.5, 0.95)
                spot = (max(-1.9, min(1.9, at[0] + out * math.cos(turn))), max(-1.65, min(1.65, at[1] + out * 0.7 * math.sin(turn))), 0.0)
                built.append(rugged("stone", (small, small * rng.uniform(0.7, 1.0), small * rng.uniform(0.5, 0.9)), spot, m["basalt"], seed=seed + len(built)))
    # The banks reach the ends of the stretch, so that it keeps its size.
    built += [rugged("stone", (0.3, 0.26, 0.16), (end * 1.85, end * 1.6, 0.0), m["basalt"], seed=seed + 90, roughness=0.1) for end in (-1, 1)]
    return built


def spring(m, seed: int) -> list:
    """The crag a river runs out of, to its right (+X): boulders heaped round a low dark cave, four metres long, its mouth in the middle. The game draws the liquid, which begins inside."""
    rng = random.Random(seed)
    boulders = [
        # The crag behind the cave, and its two shoulders.
        ((2.3, 2.7, 3.7), (-0.85, 0.1, 0.0)),
        ((2.1, 1.9, 2.7), (-0.75, 1.3, 0.0)),
        ((2.0, 1.8, 2.3), (-0.65, -1.35, 0.0)),
        # What the roof of its mouth lies on, and the roof.
        ((1.3, 1.0, 1.9), (0.5, 1.2, 0.0)),
        ((1.2, 1.0, 1.7), (0.55, -1.2, 0.0)),
        ((1.6, 2.4, 0.9), (0.35, 0.05, 1.2)),
        # The heap slopes down to the banks.
        ((0.9, 0.7, 0.9), (1.25, 1.5, 0.0)),
        ((0.8, 0.7, 0.7), (1.3, -1.5, 0.0)),
    ]
    built = [rugged("crag", tuple(side * rng.uniform(0.92, 1.08) for side in size), at, m["basalt"], seed=seed + index, roughness=0.14) for index, (size, at) in enumerate(boulders)]
    built.append(box("cave", (0.5, 1.9, 1.1), (0.25, 0.0, 0.5), m["pitch"]))
    for index in range(9):
        side, wide = 1 if index % 2 else -1, rng.uniform(0.16, 0.42)
        built.append(rugged("stone", (wide, wide * rng.uniform(0.7, 1.0), wide * rng.uniform(0.5, 0.9)), (rng.uniform(1.0, 1.85), side * rng.uniform(1.15, 1.95), 0.0), m["basalt"], seed=seed + 20 + index))
    return built


def shore(mat, radius: float, tall: float, seed: int) -> list:
    """The rocks or tufts round a pool: big ones this tall in uneven bunches, small ones between them and in the shallows."""
    rng = random.Random(seed)
    built = []
    for index in range(8):
        turn, wide = math.tau * (index + rng.uniform(-0.32, 0.32)) / 8, rng.uniform(0.45, 0.85)
        built.append(rugged("bank", (wide, wide * rng.uniform(0.65, 0.9), tall * rng.uniform(0.6, 1.15)), (radius * math.cos(turn), radius * math.sin(turn), 0.0), mat, seed=seed + index, roughness=0.18))
    for index in range(12):
        turn, out, wide = rng.uniform(0, math.tau), radius * rng.uniform(0.82, 1.08), rng.uniform(0.12, 0.28)
        built.append(rugged("stone", (wide, wide, wide * 0.7), (out * math.cos(turn), out * math.sin(turn), 0.0), mat, seed=seed + 20 + index, roughness=0.18))
    return built


def black_river(m) -> list:
    return [*river(m, 71), *skull((0.7, 0.3, -0.02), 0.36, m, turn=30, lean=-30), bar("arm", (-0.8, -0.2, 0.0), (-0.72, -0.24, 0.5), 0.06, m["pale_flesh"], 5), box("hand", (0.16, 0.07, 0.2), (-0.7, -0.25, 0.58), m["pale_flesh"], (0, 14, 0))]


def blood_river(m) -> list:
    bones = [bar("rib", (x, 0.1, 0.0), (x + 0.06, -0.12, 0.42), 0.04, m["bone"], 5, 0.02) for x in (-0.4, -0.22, -0.04)]
    return [*river(m, 79), *bones, *skull((0.9, -0.25, -0.02), 0.34, m, turn=-20, lean=-24)]


def black_spring(m) -> list:
    return [*spring(m, 101), bar("arm", (0.95, -0.95, 0.3), (1.25, -0.7, 0.85), 0.07, m["pale_flesh"], 5), box("hand", (0.16, 0.08, 0.2), (1.28, -0.67, 0.93), m["pale_flesh"], (0, 24, 0))]


def blood_spring(m) -> list:
    return [*spring(m, 113), *skull((0.75, -0.55, 1.45), 0.5, m, turn=62, lean=8), *skull((1.45, -1.05, 0.0), 0.36, m, turn=20, lean=-20)]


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
    "black_spring": black_spring,
    "blood_spring": blood_spring,
    "ferry": ferry,
    "pier": pier,
    "dead_reeds": dead_reeds,
    "soul_lantern": soul_lantern,
    "ferry_hut": ferry_hut,
}
