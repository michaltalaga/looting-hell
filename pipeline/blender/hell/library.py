"""The library of sins, where everything anyone did wrong is written down."""
import math
import random

from solids import bar, box, chain, lathe, ring, rugged, skull, tapered

# The colours books are bound in, by their materials' names.
BINDINGS = ("red_cloth", "dark_wood", "obsidian", "bark", "rust", "roof")


def shelf_of_books(m, wide: float, at: tuple, rng: random.Random, depth: float = 0.32) -> list:
    """Books side by side along X from this corner, of different heights, one now and then missing or leaning."""
    built, x = [], at[0]
    while x < at[0] + wide - 0.1:
        thick, tall = rng.choice((0.12, 0.16, 0.2)), rng.uniform(0.34, 0.5)
        if rng.random() > 0.14:
            built.append(box("book", (thick * 0.92, depth, tall), (x + thick / 2, at[1], at[2] + tall / 2), m[rng.choice(BINDINGS)], (0, 9 if rng.random() > 0.88 else 0, 0)))
        x += thick
    return built


def bookshelf(m) -> list:
    """A bookcase twice as tall as a man, chains across its shelves, a skull on top."""
    rng = random.Random(3)
    built = [box("back", (2.2, 0.1, 3.1), (0, 0.24, 1.6), m["dark_wood"]), *(box("side", (0.14, 0.6, 3.2), (side * 1.12, 0, 1.6), m["timber"]) for side in (-1, 1)), box("cornice", (2.6, 0.76, 0.18), (0, 0, 3.26), m["dark_wood"]), box("base", (2.5, 0.7, 0.2), (0, 0, 0.1), m["dark_wood"])]
    for shelf in range(5):
        z = 0.2 + shelf * 0.6
        built += [box("shelf", (2.2, 0.56, 0.08), (0, 0, z), m["timber"]), *shelf_of_books(m, 2.0, (-1.0, -0.02, z + 0.04), rng)]
    return built + [*skull((0.55, 0, 3.35), 0.44, m, turn=-14), box("tome", (0.62, 0.44, 0.16), (-0.45, 0, 3.43), m["red_cloth"], (0, 0, 14)), box("tome", (0.5, 0.36, 0.13), (-0.42, 0, 3.57), m["obsidian"], (0, 0, -8)), *chain("chain", (-1.05, -0.32, 2.05), (1.05, -0.32, 1.7), m["iron"], 0.22)]


def book_heap(m) -> list:
    """A hill of books nobody will read again, one open on top."""
    rng = random.Random(11)
    built = []
    for layer, (count, reach) in enumerate(((13, 0.95), (9, 0.66), (6, 0.42), (3, 0.2))):
        for index in range(count):
            a = math.tau * (index + rng.random() * 0.5) / count
            built.append(box("book", (rng.uniform(0.44, 0.66), rng.uniform(0.32, 0.44), rng.uniform(0.12, 0.2)), (reach * math.cos(a), reach * 0.8 * math.sin(a), 0.09 + layer * 0.19), m[rng.choice(BINDINGS)], (rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(0, 180))))
            if index % 3 == 0:
                built.append(box("page", (0.4, 0.3, 0.06), (reach * 1.05 * math.cos(a + 0.3), reach * 0.86 * math.sin(a + 0.3), 0.2 + layer * 0.19), m["wax"], (rng.uniform(-10, 10), rng.uniform(-10, 10), rng.uniform(0, 180))))
    return built + [box("leaf", (0.36, 0.5, 0.07), (side * 0.18, -0.02, 0.94), m["wax"], (12, side * -14, 0)) for side in (-1, 1)] + [box("cover", (0.84, 0.56, 0.05), (0, 0, 0.87), m["red_cloth"], (12, 0, 0))]


def lectern(m) -> list:
    """An eagle-shaped lectern gone wrong: a bat with spread wings holds up a chained book."""
    built = [lathe("foot", [(0.5, 0.0), (0.44, 0.14), (0.14, 0.26), (0.11, 0.85), (0.24, 0.95), (0.0, 0.95)], m["bronze"], 8), rugged("body", (0.36, 0.34, 0.52), (0, 0, 1.18), m["obsidian"], seed=3, roughness=0.05), rugged("head", (0.28, 0.28, 0.26), (0, -0.2, 1.46), m["obsidian"], seed=4, roughness=0.05)]
    built += [bar("ear", (side * 0.08, -0.18, 1.54), (side * 0.15, -0.16, 1.74), 0.06, m["obsidian"], 4, 0.01) for side in (-1, 1)] + [box("eye", (0.07, 0.05, 0.06), (side * 0.07, -0.34, 1.48), m["red_window"]) for side in (-1, 1)]
    for side in (-1, 1):
        built += [bar("wing", (side * 0.12, 0.02, 1.3), (side * 0.62, 0.04, 1.62), 0.05, m["obsidian"], 5), tapered("web", (0.5, 0.05), (0.62, 0.05), 0.42, (side * 0.42, 0.05, 1.1), m["dis_roof"], (0, side * 14, 0))]
    built += [box("board", (0.95, 0.66, 0.08), (0, 0.06, 1.74), m["dark_wood"], (28, 0, 0)), *(box("page", (0.38, 0.5, 0.08), (side * 0.2, 0.05, 1.82), m["wax"], (28, side * -7, 0)) for side in (-1, 1)), box("ribbon", (0.06, 0.05, 0.4), (0.03, -0.27, 1.5), m["red_cloth"])]
    return built + chain("chain", (0.45, -0.14, 1.62), (0.42, -0.12, 0.2), m["iron"], 0.18)


def giant_inkwell(m) -> list:
    """An inkwell as big as a barrel, a black feather for a quill, ink running down its side."""
    built = [lathe("well", [(0.72, 0.0), (0.78, 0.12), (0.8, 0.62), (0.56, 0.86), (0.44, 0.9), (0.44, 1.02), (0.36, 1.02), (0.36, 0.94), (0.0, 0.94)], m["marble"], 10), lathe("ink", [(0.0, 0.97), (0.37, 0.97)], m["pitch"], 10), ring("band", 0.8, 0.1, (0, 0, 0.36), m["gold"], segments=10)]
    built += [box("run", (0.14, 0.06, 0.55), (-0.3, -0.72, 0.52), m["pitch"], (8, 0, -20)), box("run", (0.12, 0.06, 0.34), (0.12, -0.78, 0.6), m["pitch"], (8, 0, 6)), lathe("puddle", [(0.0, 0.02), (0.55, 0.02), (0.6, 0.0)], m["pitch"], 9)]
    built[-1].location = (-0.45, -0.75, 0.0)
    shaft = ((0.05, 0.0, 0.9), (0.85, 0.12, 2.75))
    built.append(bar("shaft", *shaft, 0.045, m["bone"], 5, 0.02))
    for index in range(7):
        share = 0.34 + index * 0.1
        at = tuple(a + (b - a) * share for a, b in zip(*shaft))
        wide = 0.5 * math.sin(math.pi * min(1, 0.25 + index * 0.115)) + 0.12
        built += [box("barb", (wide, 0.05, 0.24), at, m["obsidian" if index % 2 else "dis_roof"], (0, 23 + 8, 0))]
    return built


def scroll_rack(m) -> list:
    """Pigeonholes full of rolled confessions, some on the floor."""
    rng = random.Random(8)
    built = [box("back", (2.2, 0.1, 1.9), (0, 0.24, 1.0), m["dark_wood"]), box("base", (2.4, 0.66, 0.16), (0, 0, 0.08), m["dark_wood"]), box("top", (2.4, 0.7, 0.12), (0, 0, 1.98), m["dark_wood"])]
    built += [box("upright", (0.08, 0.56, 1.8), (-1.1 + index * 0.55, 0, 1.04), m["timber"]) for index in range(5)] + [box("shelf", (2.2, 0.56, 0.07), (0, 0, 0.62 + index * 0.46), m["timber"]) for index in range(3)]
    for column in range(4):
        for row in range(4):
            for index in range(rng.choice((0, 2, 3, 3))):
                at = (-0.94 + column * 0.55 + index * 0.13, -0.12, 0.25 + row * 0.46 + 0.1 * (index % 2))
                built += [bar("scroll", (at[0], 0.2, at[2]), (at[0], -0.36, at[2]), 0.07, m["wax"], 6), box("seal", (0.06, 0.04, 0.06), (at[0], -0.37, at[2]), m["red_cloth"])]
    return built + [bar("scroll", (-0.7, -0.75, 0.08), (-0.2, -0.62, 0.08), 0.08, m["wax"], 6), bar("scroll", (0.45, -0.55, 0.08), (0.8, -0.85, 0.08), 0.08, m["wax"], 6), box("sheet", (0.5, 0.4, 0.03), (0.05, -0.85, 0.02), m["wax"], (0, 0, 24))]


def rings_of_hell(m) -> list:
    """The scholars' model of Hell: nine terraces down into a hole, in a bronze stand, lit from the bottom."""
    built = [bar("leg", (0.72 * math.cos(math.radians(a)), 0.72 * math.sin(math.radians(a)), 0.0), (0.4 * math.cos(math.radians(a)), 0.4 * math.sin(math.radians(a)), 0.95), 0.07, m["bronze"], 5) for a in (-135, -45, 45, 135)] + [ring("hoop", 0.98, 0.14, (0, 0, 1.42), m["bronze"], segments=16)]
    names = ("cave_stone", "ice", "red_cloth", "gold", "black_water", "dis_brick", "blood", "basalt", "ice")
    for index, name in enumerate(names):
        reach = 0.95 - index * 0.095
        built.append(ring("terrace", reach - 0.05, 0.12, (0, 0, 1.36 - index * 0.075), m[name], segments=16))
    built += [lathe("cone", [(0.0, 0.5), (0.25, 0.55), (1.02, 1.3), (0.92, 1.32), (0.0, 0.66)], m["cave_stone"], 16), lathe("bottom", [(0.0, 0.79), (0.13, 0.79)], m["soul"], 8)]
    return built + [bar("pointer", (0.9, 0.0, 1.45), (1.35, -0.1, 1.95), 0.04, m["gold"], 5), rugged("ball", (0.2, 0.2, 0.2), (1.37, -0.1, 1.98), m["red_cloth"], seed=2, roughness=0.03)]


def candle_desk(m) -> list:
    """A clerk's high desk with a stool, a stack of papers taller than the clerk on each side."""
    rng = random.Random(21)
    built = [tapered("desk", (1.3, 0.7), (1.2, 0.6), 0.95, (0, 0, 0.0), m["dark_wood"]), box("top", (1.45, 0.85, 0.1), (0, -0.02, 1.08), m["wood"], (16, 0, 0)), box("sheet", (0.5, 0.5, 0.04), (0.05, -0.05, 1.15), m["wax"], (16, 0, 4)), bar("quill", (0.35, 0.0, 1.16), (0.5, 0.12, 1.56), 0.03, m["snow"], 4, 0.06)]
    built += [box("seat", (0.44, 0.44, 0.1), (0, 0.85, 0.72), m["wood"]), *(bar("leg", (sx * 0.24, 0.85 + sy * 0.24, 0.0), (sx * 0.14, 0.85 + sy * 0.14, 0.7), 0.045, m["timber"], 4) for sx in (-1, 1) for sy in (-1, 1))]
    for x, tall in ((-1.05, 15), (1.1, 11)):
        built += [box("paper", (rng.uniform(0.5, 0.6), rng.uniform(0.4, 0.48), 0.11), (x + rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 0.06 + index * 0.115), m["wax" if index % 3 else "bone"], (0, 0, rng.uniform(-9, 9))) for index in range(tall)]
    return built + [bar("candle", (-0.5, 0.2, 1.18), (-0.5, 0.2, 1.42), 0.07, m["wax"], 6), bar("flame", (-0.5, 0.2, 1.42), (-0.5, 0.2, 1.66), 0.06, m["flame"], 5, 0.01)]


SHAPES = {
    "bookshelf": bookshelf,
    "book_heap": book_heap,
    "lectern": lectern,
    "giant_inkwell": giant_inkwell,
    "scroll_rack": scroll_rack,
    "rings_of_hell": rings_of_hell,
    "candle_desk": candle_desk,
}
