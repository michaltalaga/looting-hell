"""The burning sands, where it rains fire on the blasphemers: a desert with what was here before hell half buried in it."""
import math

from solids import bar, box, column, lathe, placed, ring, rugged, skull, tapered


def dune(m) -> list:
    """A drift of sand with a sharp crest, a hand sticking out of it."""
    built = [rugged("drift", (3.2, 1.7, 1.3), (0, 0.1, 0.0), m["sand"], seed=81, roughness=0.05), rugged("drift", (1.9, 1.2, 0.9), (-1.0, -0.4, 0.0), m["sand"], seed=82, roughness=0.05), rugged("drift", (1.7, 1.1, 0.75), (1.1, -0.35, 0.0), m["sand"], seed=83, roughness=0.05)]
    return built + [bar("arm", (0.35, -0.55, 0.3), (0.45, -0.7, 0.85), 0.075, m["bone"], 5), *(bar("finger", (0.45 + (index - 1) * 0.05, -0.7, 0.83), (0.47 + (index - 1) * 0.12, -0.72, 1.05), 0.03, m["bone"], 4) for index in range(3))]


def colossus_head(m) -> list:
    """The head of a fallen giant statue sunk in the sand to its cheek, looking up from under a golden crown."""
    turn = (-16, 24, 0)
    across, up, out = (0.91, 0.0, -0.41), (0.39, 0.27, 0.88), (0.11, -0.96, 0.25)
    middle = (-0.2, 0.0, 0.85)

    def on(right: float, high: float, front: float) -> tuple:
        return tuple(middle[axis] + across[axis] * right + up[axis] * high + out[axis] * front for axis in range(3))

    built = [box("head", (1.7, 1.6, 2.0), on(0, 0, 0), m["sandstone"], turn), box("jaw", (1.3, 0.3, 0.6), on(0, -0.6, 0.85), m["sandstone"], turn), box("nose", (0.34, 0.4, 0.75), on(0, -0.05, 0.95), m["sandstone"], turn), box("brow", (1.6, 0.26, 0.2), on(0, 0.42, 0.88), m["sandstone"], turn), box("mouth", (0.75, 0.12, 0.13), on(0, -0.6, 1.0), m["pitch"], turn)]
    built += [box("eye", (0.42, 0.12, 0.24), on(side * 0.46, 0.18, 0.8), m["pitch"], turn) for side in (-1, 1)] + [box("ear", (0.2, 0.4, 0.55), on(side * 0.92, 0, 0.1), m["sandstone"], turn) for side in (-1, 1)]
    built += [box("crown", (1.86, 1.76, 0.36), on(0, 0.85, 0), m["gold"], turn)] + [placed(tapered("point", (0.36, 0.3), (0.06, 0.06), 0.6, (0, 0, 0), m["gold"]), on(x, 0.98, y), turn) for x in (-0.72, 0, 0.72) for y in (-0.7, 0.72)]
    return built + [rugged("sand", (3.3, 2.7, 0.9), (0.0, 0.1, 0.0), m["sand"], seed=84, roughness=0.06), rugged("chip", (0.5, 0.45, 0.4), (-1.45, -1.0, 0.1), m["sandstone"], seed=85)]


def giant_feet(m) -> list:
    """Two sandalled feet of a colossus on their plinth, the rest of it gone from the shins up."""
    built = [box("plinth", (3.0, 2.5, 0.5), (0, 0, 0.25), m["cave_stone"]), box("ledge", (3.2, 2.7, 0.14), (0, 0, 0.07), m["cave_stone"])]
    for side, tall in ((-1, 1.9), (1, 1.15)):
        x = side * 0.68
        built += [box("sole", (0.95, 1.95, 0.16), (x, -0.12, 0.58), m["bark"]), tapered("foot", (0.8, 1.45), (0.62, 0.7), 0.5, (x, 0.1, 0.66), m["sandstone"]), column("leg", (x, 0.45, 0.8), 0.38, tall, m["sandstone"], 8), rugged("break", (0.74, 0.74, 0.45), (x, 0.45, 0.8 + tall), m["sandstone"], seed=86 + side, roughness=0.24)]
        built += [box("toe", (wide, 0.5, 0.26), (x + side * off, -0.82, 0.76), m["sandstone"]) for wide, off in ((0.27, -0.27), (0.17, -0.03), (0.16, 0.15), (0.14, 0.31))]
        built += [box("strap", (0.86, 0.2, 0.12), (x, -0.42, 0.98), m["gold"], (-28, 0, 0)), ring("strap", 0.4, 0.14, (x, 0.45, 1.4), m["gold"], segments=8)]
    return built + [box("letter", (0.13, 0.05, 0.22), (-0.92 + index * 0.23, -1.26, 0.3), m["gold"]) for index in range(9)] + [rugged("sand", (3.8, 1.2, 0.5), (0.2, 1.2, 0.0), m["sand"], seed=88, roughness=0.06)]


def obelisk(m) -> list:
    """A needle of dark stone three men high, signs burning down its face."""
    built = [box("base", (1.4, 1.4, 0.4), (0, 0, 0.2), m["cave_stone"]), tapered("needle", (0.95, 0.95), (0.6, 0.6), 4.3, (0, 0, 0.4), m["obsidian"]), tapered("tip", (0.6, 0.6), (0.04, 0.04), 0.6, (0, 0, 4.7), m["gold"])]
    for index in range(6):
        z = 1.0 + index * 0.6
        y = -0.475 + (z - 0.4) * 0.175 / 4.3 - 0.02
        built += [box("sign", ((0.34, 0.14, 0.3)[index % 3], 0.05, 0.12), (0, y, z), m["red_window"], (3, (0, 45, 0)[index % 3], 0)), box("sign", (0.1, 0.05, 0.3), ((0.0, 0.14, -0.1)[index % 3], y, z + 0.06), m["red_window"], (3, 0, 0))]
    return built + [rugged("sand", (1.8, 1.2, 0.5), (0.4, 0.5, 0.0), m["sand"], seed=89, roughness=0.06)]


def whale_bones(m) -> list:
    """The bones of a sea beast in the desert: a skull with a beak and a row of ribs, too large for this world."""
    built = [rugged("sand", (5.2, 2.0, 0.5), (0, 0, 0.0), m["sand"], seed=90, roughness=0.06)]
    for index in range(6):
        x, reach = -0.3 + index * 0.46, 1.0 - abs(index - 1.5) * 0.14
        for side in (-1, 1):
            built += [bar("rib", (x, side * reach * 0.75, 0.0), (x + 0.05, side * reach * 0.85, reach * 1.2), 0.09, m["bone"], 6, 0.08), bar("rib", (x + 0.05, side * reach * 0.85, reach * 1.16), (x + 0.1, side * 0.12, reach * 1.85), 0.08, m["bone"], 6, 0.05)]
        built.append(rugged("spine", (0.4, 0.34, 0.3), (x + 0.1, 0, reach * 1.88), m["old_bone"], seed=91, roughness=0.1))
    built += [rugged("skull", (1.1, 1.0, 0.95), (-1.35, 0, 0.5), m["bone"], seed=92, roughness=0.08), tapered("beak", (0.75, 0.7), (0.2, 0.16), 1.3, (-1.65, 0, 0.5), m["bone"], (0, -96, 0)), *(box("eye", (0.32, 0.12, 0.3), (-1.4, side * 0.46, 0.66), m["pitch"]) for side in (-1, 1))]
    return built + [rugged("tail", (0.36 - index * 0.05,) * 3, (2.5 + index * 0.3, 0, 0.5 - index * 0.1), m["old_bone"], seed=93, roughness=0.1) for index in range(3)]


def scorched_wagon(m) -> list:
    """A wagon that did not make it across: burnt hoops, one wheel off, the ox's skull in the shafts."""
    built = [box("floor", (2.6, 1.2, 0.14), (0, 0, 0.55), m["charred"], (0, 5, 0)), *(box("side", (2.6, 0.1, 0.45), (0, side * 0.6, 0.8), m["charred"], (0, 5, 0)) for side in (-1, 1)), *(placed(disc_wheel(m), (sx * 0.8, sy * 0.72, 0.45 - sx * 0.05), (0, 90, 90)) for sx, sy in ((-1, -1), (-1, 1), (1, 1))), placed(disc_wheel(m), (1.15, -1.1, 0.1), (8, 0, 0))]
    for x, whole in ((-1.0, True), (-0.35, True), (0.35, False), (1.0, True)):
        for side in ((-1, 1) if whole else (1,)):
            built += [bar("hoop", (x, side * 0.6, 0.95), (x, side * 0.52, 1.7), 0.05, m["charred"], 5), bar("hoop", (x, side * 0.52, 1.68), (x, 0, 2.05), 0.05, m["charred"], 5)]
    built += [box("rag", (1.2, 0.06, 0.6), (-0.7, 0.6, 1.4), m["linen"], (6, 0, 0)), box("rag", (0.7, 0.7, 0.05), (-0.7, 0.3, 1.95), m["linen"], (-32, 0, 0))]
    return built + [bar("shaft", (-1.3, side * 0.3, 0.6), (-2.3, side * 0.3, 0.2), 0.06, m["charred"], 5) for side in (-1, 1)] + skull((-2.2, -0.1, 0.0), 0.5, m, turn=-60, horns=True) + [rugged("sand", (1.8, 1.0, 0.4), (0.9, -0.9, -0.02), m["sand"], seed=94, roughness=0.06)]


def disc_wheel(m):
    return lathe("wheel", [(0.0, -0.06), (0.45, -0.06), (0.45, 0.06), (0.0, 0.06)], m["dark_wood"], 11)


def fire_rain(m) -> list:
    """Where a flake of the burning rain came down: glass and sand thrown up round a glowing crater."""
    built = [lathe("crater", [(0.0, 0.08), (0.62, 0.1), (0.95, 0.42), (1.35, 0.0)], m["sand"], 13), lathe("glow", [(0.0, 0.12), (0.6, 0.13)], m["lava"], 11)]
    built += [bar("glass", (0.85 * math.cos(math.radians(a)), 0.85 * math.sin(math.radians(a)), 0.25), (1.2 * math.cos(math.radians(a)), 1.2 * math.sin(math.radians(a)), tall), 0.12, m["obsidian"], 4, 0.01) for a, tall in ((20, 0.95), (75, 0.8), (130, 1.05), (190, 0.75), (250, 0.7), (310, 0.85))]
    return built + [rugged("stone", (0.6, 0.6, 0.5), (0.05, 0.05, 0.22), m["charred"], seed=95, roughness=0.18)]


def bone_cactus(m) -> list:
    """A cactus grown out of a skeleton, red flowers in its ribs."""
    built = [bar("trunk", (0, 0, 0.0), (0, 0, 2.1), 0.26, m["leaves"], 8, 0.2), rugged("top", (0.42, 0.42, 0.4), (0, 0, 2.12), m["leaves"], seed=96, roughness=0.05)]
    for side, low, high in ((-1, 0.9, 1.75), (1, 1.2, 2.0)):
        built += [bar("arm", (0, 0, low), (side * 0.55, 0, low + 0.1), 0.16, m["leaves"], 7), bar("arm", (side * 0.55, 0, low + 0.02), (side * 0.58, 0, high), 0.16, m["leaves"], 7, 0.12), rugged("tip", (0.26, 0.26, 0.24), (side * 0.58, 0, high), m["leaves"], seed=97, roughness=0.05), rugged("flower", (0.24, 0.24, 0.18), (side * 0.58, 0, high + 0.13), m["blood"], seed=98, roughness=0.12)]
    built += [bar("rib", (side * 0.06, -0.24, z), (side * 0.32, -0.14, z - 0.06), 0.04, m["bone"], 5) for side in (-1, 1) for z in (1.05, 1.25, 1.45)] + [box("spine", (0.08, 0.08, 0.7), (0, -0.25, 1.2), m["bone"])]
    return built + skull((0, -0.22, 1.6), 0.4, m) + [rugged("sand", (1.2, 1.1, 0.3), (0, 0, 0.0), m["sand"], seed=99, roughness=0.07)]


SHAPES = {
    "dune": dune,
    "colossus_head": colossus_head,
    "giant_feet": giant_feet,
    "obelisk": obelisk,
    "whale_bones": whale_bones,
    "scorched_wagon": scorched_wagon,
    "fire_rain": fire_rain,
    "bone_cactus": bone_cactus,
}
