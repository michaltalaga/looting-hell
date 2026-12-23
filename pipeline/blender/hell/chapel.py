"""The black chapel, where hell says its own mass: an altar, pews, a pulpit, an organ of bones."""
import math

from solids import bar, box, column, lathe, placed, prism, ring, rugged, skull, tapered


def black_altar(m) -> list:
    """An altar of obsidian under a red cloth, a horned skull and candles on it, blood running down its front."""
    built = [box("step", (3.0, 1.7, 0.22), (0, 0, 0.11), m["basalt"]), box("block", (2.2, 0.95, 0.85), (0, 0.1, 0.62), m["obsidian"]), box("top", (2.5, 1.15, 0.16), (0, 0.1, 1.1), m["marble"]), box("cloth", (0.95, 1.2, 0.05), (0, 0.09, 1.2), m["red_cloth"]), box("cloth", (0.95, 0.06, 0.75), (0, -0.5, 0.84), m["red_cloth"])]
    built += [box("sign", (0.1, 0.05, 0.5), (0, -0.54, 0.84), m["gold"]), box("sign", (0.36, 0.05, 0.1), (0, -0.54, 0.7), m["gold"]), *skull((0, 0.05, 1.22), 0.62, m, horns=True)]
    built += [box("blood", (0.16, 0.05, drop), (x, -0.49, 1.05 - drop / 2), m["blood"]) for x, drop in ((-0.78, 0.6), (-0.62, 0.35), (0.7, 0.5), (0.9, 0.75))]
    for side in (-1, 1):
        for index, tall in enumerate((0.5, 0.36)):
            x = side * (0.85 + index * 0.24)
            built += [lathe("candle", [(0.08, 0.0), (0.07, tall), (0.0, tall)], m["wax"], 7)]
            built[-1].location = (x, 0.2 - index * 0.2, 1.18)
            built += [bar("flame", (x, 0.2 - index * 0.2, 1.18 + tall), (x, 0.2 - index * 0.2, 1.4 + tall), 0.06, m["flame"], 5, 0.01)]
    return built


def pew(m) -> list:
    """A long bench with a high back and carved ends, one end split."""
    built = [box("seat", (2.5, 0.5, 0.1), (0, 0, 0.5), m["wood"]), box("back", (2.5, 0.1, 0.75), (0, 0.28, 0.92), m["dark_wood"], (-8, 0, 0)), box("rail", (2.6, 0.16, 0.12), (0, 0.34, 1.32), m["wood"])]
    for side, tall in ((-1, 1.45), (1, 1.2)):
        built += [box("end", (0.14, 0.75, tall), (side * 1.28, 0.06, tall / 2), m["dark_wood"]), rugged("knob", (0.26, 0.26, 0.3), (side * 1.28, 0.3, tall + 0.08), m["wood"], seed=3, roughness=0.05)]
    return built + [box("kneeler", (2.3, 0.22, 0.14), (0, -0.5, 0.14), m["dark_wood"])]


def pulpit(m) -> list:
    """A pulpit on a twisted foot, a winding stair behind it, a black book on its rail and a canopy over it."""
    built = [lathe("foot", [(0.55, 0.0), (0.3, 0.25), (0.24, 0.7), (0.6, 1.15)], m["dark_wood"], 8), lathe("tub", [(0.62, 1.15), (0.78, 1.3), (0.78, 2.1), (0.68, 2.1), (0.68, 1.35), (0.0, 1.35)], m["wood"], 8), ring("rim", 0.76, 0.14, (0, 0, 2.12), m["dark_wood"], segments=8)]
    built += [box("panel", (0.34, 0.06, 0.5), (0.72 * math.cos(math.radians(a)), 0.72 * math.sin(math.radians(a)), 1.7), m["red_cloth"], (0, 0, a + 90)) for a in (-112.5, -67.5, -157.5, -22.5)]
    built += [box("step", (0.9, 0.34, 0.14), (1.0, 0.95 - index * 0.3, 0.24 + index * 0.24), m["dark_wood"]) for index in range(5)] + [box("side", (0.1, 1.7, 0.18), (1.42, 0.35, 0.72), m["wood"], (-38, 0, 0))]
    built += [box("back", (0.7, 0.1, 1.9), (0, 0.72, 2.6), m["dark_wood"]), lathe("canopy", [(0.98, 3.4), (0.9, 3.55), (0.3, 3.75), (0.0, 4.1)], m["dark_wood"], 8), ring("rim", 0.94, 0.14, (0, 0, 3.42), m["gold"], segments=8)]
    return built + [box("book", (0.5, 0.36, 0.1), (0, -0.72, 2.28), m["obsidian"], (24, 0, 0)), box("page", (0.42, 0.28, 0.06), (0, -0.73, 2.34), m["wax"], (24, 0, 0))]


def confessional(m) -> list:
    """A confessional of dark wood: the demon's door in the middle with an eye at the grille, a red curtain on each side."""
    built = [box("base", (2.9, 1.3, 0.18), (0, 0, 0.09), m["dark_wood"]), box("body", (2.7, 1.1, 2.2), (0, 0.06, 1.25), m["timber"]), box("cornice", (3.0, 1.35, 0.16), (0, 0, 2.42), m["dark_wood"]), prism("gable", 1.1, 1.2, 0.55, 2.5, m["dark_wood"])]
    built[-1].rotation_euler = (0, 0, math.radians(90))
    built += [box("door", (0.8, 0.1, 1.85), (0, -0.52, 1.16), m["wood"]), box("grille", (0.5, 0.06, 0.5), (0, -0.58, 1.62), m["pitch"])] + [box("bar", (0.05, 0.06, 0.52), (x, -0.61, 1.62), m["iron"]) for x in (-0.14, 0.14)] + [box("eye", (0.1, 0.06, 0.12), (side * 0.07, -0.6, 1.66), m["red_window"]) for side in (-1, 1)]
    for side in (-1, 1):
        built += [box("curtain", (0.2, 0.12, 1.75), (side * 0.92 + (index - 1) * 0.2, -0.52 - 0.04 * (index % 2), 1.14), m["red_cloth"]) for index in range(3)] + [box("rod", (0.75, 0.08, 0.08), (side * 0.92, -0.58, 2.06), m["bronze"])]
    return built + [box("post", (0.14, 0.16, 2.2), (x, -0.54, 1.25), m["dark_wood"]) for x in (-1.32, -0.48, 0.48, 1.32)]


def bone_organ(m) -> list:
    """An organ whose pipes are giant bones, a skull over the keys."""
    built = [box("case", (3.0, 1.0, 1.0), (0, 0.2, 0.5), m["dark_wood"]), box("shelf", (3.2, 1.2, 0.14), (0, 0.15, 1.05), m["timber"]), box("desk", (1.5, 0.5, 0.12), (0, -0.52, 0.85), m["wood"]), box("keys", (1.3, 0.26, 0.05), (0, -0.62, 0.94), m["bone"]), *(box("black", (0.07, 0.16, 0.05), (-0.54 + index * 0.18, -0.57, 0.97), m["pitch"]) for index in range(7)), *(box("leg", (0.12, 0.12, 0.8), (side * 0.65, -0.68, 0.4), m["timber"]) for side in (-1, 1))]
    for index in range(9):
        x = -1.28 + index * 0.32
        tall = 1.1 + 1.5 * abs(index - 4) / 4 if index != 4 else 0
        if tall:
            built += [lathe("pipe", [(0.13, 0.0), (0.09, 0.16), (0.09, tall - 0.2), (0.15, tall - 0.08), (0.14, tall), (0.0, tall)], m["bone" if index % 2 else "old_bone"], 7)]
            built[-1].location = (x, 0.25, 1.1)
            built += [box("lip", (0.1, 0.05, 0.09), (x, 0.15, 1.42), m["pitch"])]
    built += [*skull((0, 0.1, 1.12), 0.95, m, horns=True)]
    built += [box("post", (0.2, 0.3, 3.1), (side * 1.55, 0.25, 1.55), m["dark_wood"]) for side in (-1, 1)] + [rugged("knob", (0.36, 0.36, 0.4), (side * 1.55, 0.25, 3.25), m["old_bone"], seed=8, roughness=0.08) for side in (-1, 1)]
    return built + [box("stool", (0.9, 0.36, 0.1), (0, -1.15, 0.5), m["wood"]), *(box("leg", (0.09, 0.3, 0.48), (side * 0.36, -1.15, 0.24), m["timber"]) for side in (-1, 1))]


def broken_column(m) -> list:
    """A column snapped off at twice a man's height, its top drum lying at its foot."""
    built = [box("plinth", (1.3, 1.3, 0.3), (0, 0, 0.15), m["marble"]), ring("base", 0.5, 0.2, (0, 0, 0.38), m["marble"], segments=12), column("shaft", (0, 0, 0.4), 0.44, 2.3, m["marble"], 12), rugged("break", (0.85, 0.85, 0.5), (0, 0, 2.7), m["marble"], seed=6, roughness=0.2)]
    built += [box("flute", (0.05, 0.05, 2.2), (0.44 * math.cos(math.radians(a)), 0.44 * math.sin(math.radians(a)), 1.5), m["cave_stone"], (0, 0, a)) for a in range(-165, 0, 30)]
    return built + [placed(column("drum", (0, 0, 0), 0.43, 0.9, m["marble"], 12), (0.55, -1.05, 0.42), (0, 90, 24)), rugged("chip", (0.4, 0.34, 0.3), (-0.75, -0.7, 0.08), m["marble"], seed=7)]


def chapel_window(m) -> list:
    """One wall of a ruined chapel still standing, its pointed window lit red from nowhere."""
    built = [box("wall", (0.9, 0.55, 3.2), (-1.35, 0, 1.6), m["dis_brick"]), box("wall", (0.9, 0.55, 2.5), (1.35, 0, 1.25), m["dis_brick"]), box("sill", (1.9, 0.65, 0.95), (0, 0, 0.48), m["dis_brick"]), box("sill", (2.0, 0.75, 0.14), (0, 0, 1.0), m["cave_stone"])]
    built += [box("glass", (1.8, 0.1, 1.5), (0, 0.05, 1.75), m["red_window"]), tapered("glass", (1.8, 0.1), (0.2, 0.1), 0.95, (0, 0.05, 2.5), m["red_window"])]
    built += [box("arch", (0.24, 0.6, 1.45), (side * 0.62, 0, 3.0), m["cave_stone"], (0, side * -38, 0)) for side in (-1, 1)] + [box("key", (0.36, 0.64, 0.4), (0, 0, 3.55), m["cave_stone"])]
    built += [box("mullion", (0.1, 0.16, 2.3), (x, 0, 2.1), m["iron"]) for x in (-0.3, 0.3)] + [box("bar", (1.8, 0.16, 0.1), (0, 0, z), m["iron"]) for z in (1.7, 2.4)]
    built += [box("course", (0.95, 0.6, 0.14), (-1.35, 0, 3.24), m["cave_stone"]), tapered("ragged", (0.9, 0.55), (0.4, 0.5), 0.5, (1.35, 0, 2.5), m["dis_brick"])]
    return built + [rugged("rubble", (0.8, 0.7, 0.5), (1.6, -0.6, 0.08), m["dis_brick"], seed=17), rugged("rubble", (0.5, 0.45, 0.34), (0.95, -0.75, 0.05), m["cave_stone"], seed=18)]


def blood_font(m) -> list:
    """A baptismal font brimming with blood, four little skulls round its foot."""
    built = [lathe("font", [(0.62, 0.0), (0.55, 0.18), (0.24, 0.32), (0.22, 0.7), (0.62, 0.95), (0.68, 1.15), (0.56, 1.15), (0.54, 1.05), (0.0, 1.05)], m["marble"], 8), lathe("blood", [(0.0, 1.1), (0.56, 1.1)], m["blood"], 8)]
    built += [box("drip", (0.12, 0.06, drop), (0.62 * math.cos(math.radians(a)), 0.62 * math.sin(math.radians(a)), 1.12 - drop / 2), m["blood"], (0, 0, a + 90)) for a, drop in ((-100, 0.4), (-60, 0.24), (-140, 0.3))]
    for a in (-135, -45, 45, 135):
        built += skull((0.42 * math.cos(math.radians(a)), 0.42 * math.sin(math.radians(a)), 0.16), 0.26, m, turn=a + 90)
    return built


def candelabrum(m) -> list:
    """A standing candelabrum taller than a man, five candles burning."""
    built = [bar("foot", (0.42 * math.cos(math.radians(a)), 0.42 * math.sin(math.radians(a)), 0.0), (0, 0, 0.4), 0.06, m["bronze"], 5) for a in (-90, 30, 150)] + [bar("stem", (0, 0, 0.3), (0, 0, 1.95), 0.07, m["bronze"], 7)] + [rugged("knob", (0.26, 0.26, 0.2), (0, 0, z), m["bronze"], seed=2, roughness=0.03) for z in (0.75, 1.35)]
    for x, z in ((-0.66, 1.75), (-0.34, 1.88), (0, 2.05), (0.34, 1.88), (0.66, 1.75)):
        built += [bar("arm", (0, 0, 1.45), (x, 0, z), 0.045, m["bronze"], 5), lathe("cup", [(0.05, 0.0), (0.13, 0.08), (0.0, 0.08)], m["bronze"], 7), bar("candle", (x, 0, z + 0.06), (x, 0, z + 0.32), 0.06, m["wax"], 6), bar("flame", (x, 0, z + 0.32), (x, 0, z + 0.54), 0.06, m["flame"], 5, 0.01)]
        built[-3].location = (x, 0, z)
    return built


def bell_frame(m) -> list:
    """A great bell in its timber frame, its rope hanging, a tongue of flesh for a clapper."""
    built = [bar("leg", (sx * 1.15, sy * 0.75, 0.0), (sx * 0.95, 0, 2.8), 0.11, m["timber"], 5) for sx in (-1, 1) for sy in (-1, 1)] + [box("beam", (2.6, 0.26, 0.26), (0, 0, 2.85), m["dark_wood"])] + [box("rail", (0.12, 1.3, 0.12), (side * 1.12, 0, 0.55), m["wood"]) for side in (-1, 1)]
    built += [placed(lathe("bell", [(0.78, 0.0), (0.8, 0.12), (0.62, 0.42), (0.5, 0.95), (0.36, 1.2), (0.0, 1.3)], m["bronze"], 14), (0, 0, 1.3)), ring("band", 0.66, 0.1, (0, 0, 1.68), m["gold"], segments=14), box("yoke", (0.5, 0.3, 0.22), (0, 0, 2.66), m["rust"])]
    return built + [bar("tongue", (0, 0, 1.6), (0, -0.06, 1.02), 0.13, m["flesh"], 7, 0.2), bar("rope", (0.72, 0, 2.75), (0.86, -0.1, 0.4), 0.04, m["rope"], 5)]


SHAPES = {
    "black_altar": black_altar,
    "pew": pew,
    "pulpit": pulpit,
    "confessional": confessional,
    "bone_organ": bone_organ,
    "broken_column": broken_column,
    "chapel_window": chapel_window,
    "blood_font": blood_font,
    "candelabrum": candelabrum,
    "bell_frame": bell_frame,
}
