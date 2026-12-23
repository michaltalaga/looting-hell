"""Hell's forge, where its weapons and chains are made: everything stands by something red hot."""
import math

from solids import bar, box, chain, disc, lathe, placed, ring, rugged, tapered


def forge_furnace(m) -> list:
    """A furnace of dark brick, its mouth a demon's jaw full of fire, with leather bellows at its side."""
    built = [
        tapered("body", (2.4, 1.9), (1.8, 1.5), 2.2, (0, 0.1, 0.0), m["dis_brick"]),
        tapered("chimney", (1.1, 1.0), (0.75, 0.7), 1.7, (0, 0.2, 2.2), m["dis_brick"]),
        box("rim", (0.95, 0.9, 0.16), (0, 0.2, 3.95), m["cave_stone"]),
        box("embers", (0.6, 0.55, 0.1), (0, 0.2, 4.02), m["lava"]),
        box("mouth", (1.2, 0.3, 0.8), (0, -0.82, 0.85), m["lava"]),
        box("lintel", (1.7, 0.4, 0.26), (0, -0.88, 1.38), m["cave_stone"]),
        box("sill", (1.7, 0.6, 0.3), (0, -0.98, 0.3), m["cave_stone"]),
    ]
    built += [box("jamb", (0.28, 0.4, 0.8), (side * 0.72, -0.9, 0.85), m["cave_stone"]) for side in (-1, 1)]
    built += [bar("tooth", (x, -1.06, 1.28), (x, -1.08, 0.92), 0.1, m["old_bone"], 5, 0.01) for x in (-0.42, -0.14, 0.14, 0.42)]
    built += [box("eye", (0.36, 0.12, 0.2), (side * 0.45, -0.78, 1.8), m["red_window"], (0, side * -14, 0)) for side in (-1, 1)]
    for side in (-1, 1):
        built += [bar("horn", (side * 0.8, -0.3, 2.1), (side * 1.25, -0.4, 2.45), 0.16, m["old_bone"], 6, 0.12), bar("horn", (side * 1.22, -0.4, 2.42), (side * 1.32, -0.45, 3.0), 0.12, m["old_bone"], 6, 0.01)]
    built += [tapered("bellows", (0.95, 0.75), (0.6, 0.5), 0.55, (1.75, -0.2, 0.3), m["red_cloth"]), box("board", (1.0, 0.8, 0.1), (1.75, -0.2, 0.3), m["wood"]), box("board", (0.72, 0.6, 0.1), (1.75, -0.2, 0.9), m["wood"]), bar("nozzle", (1.45, -0.2, 0.5), (1.0, -0.2, 0.45), 0.1, m["iron"], 6), bar("lever", (1.75, -0.2, 0.95), (2.3, -0.55, 1.45), 0.06, m["timber"], 5)]
    return built


def anvil(m) -> list:
    """A great anvil on a stump, a red-hot blade on it and a hammer leaning at its foot."""
    return [
        lathe("stump", [(0.62, 0.0), (0.52, 0.5), (0.0, 0.5)], m["bark"], 9),
        ring("hoop", 0.56, 0.08, (0, 0, 0.36), m["rust"], segments=9),
        tapered("foot", (0.8, 0.5), (0.4, 0.3), 0.28, (0, 0, 0.5), m["iron"]),
        tapered("face", (0.5, 0.34), (1.0, 0.42), 0.3, (0, 0, 0.78), m["iron"]),
        bar("beak", (-0.45, 0, 1.0), (-0.98, 0, 1.06), 0.15, m["iron"], 6, 0.02),
        box("blade", (1.05, 0.14, 0.06), (0.12, -0.02, 1.12), m["lava"], (0, 0, 12)),
        bar("grip", (0.6, 0.09, 1.12), (0.92, 0.16, 1.12), 0.05, m["dark_wood"], 5),
        bar("handle", (0.75, -0.62, 0.04), (0.5, -0.3, 0.92), 0.05, m["wood"], 5),
        box("head", (0.42, 0.24, 0.24), (0.5, -0.3, 0.95), m["iron"], (0, 0, 35)),
    ]


def quench_trough(m) -> list:
    """A trough of black water, hot swords put in it to cool."""
    built = [box("bottom", (2.0, 0.8, 0.12), (0, 0, 0.14), m["dark_wood"]), box("water", (1.84, 0.62, 0.06), (0, 0, 0.62), m["black_water"])]
    built += [box("side", (2.0, 0.1, 0.66), (0, side * 0.38, 0.42), m["wood"]) for side in (-1, 1)] + [box("end", (0.12, 0.84, 0.72), (side * 0.98, 0, 0.42), m["wood"]) for side in (-1, 1)]
    built += [box("band", (0.12, 0.88, 0.14), (x, 0, 0.5), m["rust"]) for x in (-0.5, 0.5)]
    for x, lean in ((-0.35, 16), (0.1, -10), (0.55, 20)):
        built += [box("blade", (0.13, 0.05, 0.7), (x, 0, 0.92), m["lava"], (0, lean, 0)), box("guard", (0.36, 0.08, 0.08), (x + math.sin(math.radians(lean)) * 0.36, 0, 1.28), m["bronze"], (0, lean, 0)), box("grip", (0.09, 0.08, 0.26), (x + math.sin(math.radians(lean)) * 0.52, 0, 1.44), m["dark_wood"], (0, lean, 0))]
    return built


def weapon_heap(m) -> list:
    """Swords, spears and shields of the beaten, stuck in a heap of scrap."""
    built = [rugged("scrap", (2.0, 1.7, 0.9), (0, 0, 0.05), m["iron"], seed=5, roughness=0.2), rugged("scrap", (1.0, 0.9, 0.7), (0.7, -0.4, 0.05), m["rust"], seed=9, roughness=0.2)]
    for x, y, lean, turn, tall in ((-0.5, 0.1, 18, 0, 1.5), (0.1, 0.3, -8, 0, 1.75), (0.55, 0.05, -24, 0, 1.4), (-0.15, -0.35, 6, 0, 1.35)):
        top = (x + math.sin(math.radians(lean)) * tall, y, 0.2 + math.cos(math.radians(lean)) * tall)
        built += [box("blade", (0.14, 0.06, tall * 0.8), ((x + top[0]) / 2 * 0.98, y, 0.2 + tall * 0.42), m["marble"], (0, lean, 0)), box("guard", (0.42, 0.09, 0.09), (x + math.sin(math.radians(lean)) * tall * 0.82, y, 0.2 + math.cos(math.radians(lean)) * tall * 0.82), m["bronze"], (0, lean, 0)), bar("grip", (x + math.sin(math.radians(lean)) * tall * 0.82, y, 0.2 + math.cos(math.radians(lean)) * tall * 0.82), top, 0.055, m["dark_wood"], 5)]
    built += [bar("spear", (-0.8, 0.35, 0.2), (-1.2, 0.45, 2.3), 0.05, m["wood"], 5), bar("spear", (-1.2, 0.45, 2.3), (-1.28, 0.47, 2.7), 0.11, m["iron"], 4, 0.01)]
    return built + [placed(lathe("shield", [(0.0, 0.0), (0.46, 0.02), (0.4, 0.1), (0.0, 0.16)], m["red_cloth"], 10), (-0.62, -0.62, 0.42), (62, 0, -20)), placed(lathe("boss", [(0.14, 0.12), (0.0, 0.24)], m["bronze"], 7), (-0.62, -0.62, 0.42), (62, 0, -20))]


def armour_stand(m) -> list:
    """A suit of horned black armour on its stand, a red glow behind the visor."""
    built = [box("foot", (0.9, 0.14, 0.12), (0, 0, 0.06), m["dark_wood"]), box("foot", (0.14, 0.9, 0.12), (0, 0, 0.06), m["dark_wood"]), box("post", (0.12, 0.12, 1.2), (0, 0, 0.6), m["timber"])]
    built += [tapered("skirt", (0.8, 0.55), (0.5, 0.36), 0.4, (0, 0, 0.72), m["rust"]), tapered("breast", (0.5, 0.36), (0.78, 0.5), 0.62, (0, 0, 1.1), m["iron"]), box("ridge", (0.1, 0.12, 0.5), (0, -0.24, 1.42), m["bronze"], (12, 0, 0))]
    built += [rugged("shoulder", (0.46, 0.46, 0.36), (side * 0.5, 0, 1.66), m["iron"], seed=3, roughness=0.04) for side in (-1, 1)] + [bar("arm", (side * 0.52, 0, 1.6), (side * 0.6, -0.1, 1.02), 0.11, m["iron"], 6, 0.09) for side in (-1, 1)]
    built += [lathe("helm", [(0.2, 1.74), (0.25, 1.95), (0.2, 2.15), (0.0, 2.26)], m["iron"], 9), box("visor", (0.32, 0.1, 0.07), (0, -0.22, 1.97), m["red_window"])]
    for side in (-1, 1):
        built += [bar("horn", (side * 0.2, 0, 2.05), (side * 0.42, 0, 2.18), 0.08, m["old_bone"], 5, 0.06), bar("horn", (side * 0.41, 0, 2.16), (side * 0.46, 0, 2.5), 0.06, m["old_bone"], 5, 0.01)]
    return built


def crucible(m) -> list:
    """A crucible of molten metal hung from a crane, tipped so that it pours into a mould."""
    built = [box("beam", (2.6, 0.22, 0.2), (0, 0.3, 0.1), m["dark_wood"]), box("post", (0.24, 0.24, 3.0), (1.05, 0.3, 1.5), m["timber"]), box("arm", (2.0, 0.2, 0.22), (0.25, 0.3, 2.9), m["timber"]), box("brace", (0.95, 0.14, 0.16), (0.72, 0.3, 2.52), m["timber"], (0, 45, 0))]
    built += [*chain("chain", (-0.35, 0.3, 2.8), (-0.35, 0.3, 2.35), m["iron"])]
    built += [bar("yoke", (-0.35, 0.3, 2.35), (-0.35 + side * 0.55, 0.3, 1.8), 0.05, m["rust"], 5) for side in (-1, 1)]
    built += [placed(lathe("pot", [(0.0, -0.45), (0.4, -0.4), (0.55, 0.1), (0.6, 0.3), (0.46, 0.3), (0.42, 0.2), (0.0, 0.2)], m["iron"], 12), (-0.35, 0.3, 1.6), (0, -24, 0)), placed(lathe("metal", [(0.0, 0.22), (0.47, 0.22), (0.0, 0.26)], m["lava"], 12), (-0.35, 0.3, 1.6), (0, -24, 0))]
    built += [bar("stream", (-0.95, 0.3, 1.62), (-1.05, 0.3, 0.35), 0.09, m["lava"], 6, 0.12), box("mould", (0.95, 0.75, 0.34), (-1.05, 0.3, 0.17), m["cave_stone"]), box("cast", (0.7, 0.42, 0.06), (-1.05, 0.3, 0.35), m["lava"])]
    return built


def grindstone(m) -> list:
    """A grindstone taller than a man's waist in its trestle, a crank at its side, a sword laid on it."""
    built = [placed(disc("stone", 0.62, 0.26, (0, 0, 0), m["stone"], 14), (0, 0, 0.95), (0, 90, 90)), ring("wear", 0.6, 0.12, (0, 0, 0.95), m["cave_stone"], (90, 0, 0), 14)]
    for side in (-1, 1):
        built += [bar("leg", (0.62, side * 0.32, 0.0), (0.0, side * 0.26, 1.0), 0.07, m["timber"], 5), bar("leg", (-0.62, side * 0.32, 0.0), (0.0, side * 0.26, 1.0), 0.07, m["timber"], 5), box("rail", (1.1, 0.1, 0.12), (0, side * 0.31, 0.3), m["wood"])]
    return built + [bar("axle", (0, -0.48, 0.95), (0, 0.34, 0.95), 0.06, m["iron"], 6), bar("crank", (0, -0.46, 0.95), (0.24, -0.46, 0.72), 0.05, m["iron"], 5), bar("handle", (0.24, -0.44, 0.72), (0.24, -0.72, 0.72), 0.05, m["wood"], 5), box("sword", (1.1, 0.13, 0.05), (0.3, 0, 1.6), m["marble"], (0, 14, 0)), box("guard", (0.09, 0.4, 0.09), (0.86, 0, 1.46), m["bronze"], (0, 14, 0)), bar("grip", (0.86, 0, 1.46), (1.14, 0, 1.39), 0.05, m["dark_wood"], 5)]


def chain_rack(m) -> list:
    """A frame hung with chains, hooks and shackles, waiting to be used."""
    built = [box("post", (0.18, 0.18, 2.3), (side * 1.0, 0, 1.15), m["timber"]) for side in (-1, 1)] + [box("foot", (0.2, 1.0, 0.16), (side * 1.0, 0, 0.08), m["dark_wood"]) for side in (-1, 1)] + [box("beam", (2.4, 0.2, 0.2), (0, 0, 2.25), m["timber"])]
    for x, low in ((-0.7, 0.9), (-0.25, 0.5), (0.22, 1.15), (0.66, 0.7)):
        built += [*chain("chain", (x, 0, 2.15), (x, 0, low), m["iron"], 0.2)]
        built += [ring("shackle", 0.17, 0.08, (x, 0, low - 0.16), m["rust"], (90, 0, 0), 9)] if x in (-0.7, 0.22) else [bar("hook", (x, 0, low), (x + 0.12, 0, low - 0.25), 0.05, m["rust"], 5), bar("hook", (x + 0.12, 0, low - 0.25), (x + 0.26, 0, low - 0.02), 0.05, m["rust"], 5, 0.01)]
    return built + [rugged("heap", (1.0, 0.7, 0.34), (0.25, -0.1, 0.05), m["iron"], seed=12, roughness=0.24)]


def ingots(m) -> list:
    """Bars of black iron stacked crosswise, the newest still glowing on top."""
    built = []
    for row, (count, wide) in enumerate(((4, 1.5), (4, 1.5), (3, 1.3), (3, 1.3), (2, 1.0))):
        for index in range(count):
            off = (index - (count - 1) / 2) * 0.36
            hot = row == 4 or (row == 3 and index == 1)
            built.append(tapered("ingot", (wide, 0.32) if row % 2 else (0.32, wide), (wide * 0.92, 0.2) if row % 2 else (0.2, wide * 0.92), 0.2, (0, off, row * 0.2) if row % 2 else (off, 0, row * 0.2), m["lava" if hot else "iron"]))
    return built


def trip_hammer(m) -> list:
    """A hammer the size of a man, lifted by a toothed wheel, over a block with a hot plate on it."""
    built = [box("base", (3.2, 1.2, 0.2), (0, 0, 0.1), m["dark_wood"]), *(box("post", (0.24, 0.24, 1.9), (0.35, side * 0.42, 1.1), m["timber"]) for side in (-1, 1)), box("cap", (0.36, 1.2, 0.2), (0.35, 0, 2.05), m["timber"]), bar("shaft", (1.2, 0, 1.0), (-1.05, 0, 1.85), 0.11, m["wood"], 6)]
    built += [tapered("head", (0.72, 0.62), (0.56, 0.5), 0.85, (-1.12, 0, 1.38), m["iron"]), box("band", (0.7, 0.62, 0.12), (-1.12, 0, 1.95), m["bronze"]), tapered("block", (1.0, 0.95), (0.8, 0.75), 0.6, (-1.12, 0, 0.2), m["cave_stone"]), box("plate", (0.66, 0.5, 0.08), (-1.12, 0, 0.84), m["lava"])]
    built += [placed(disc("wheel", 0.62, 0.3, (0, 0, 0), m["dark_wood"], 12), (1.25, 0, 0.9), (0, 90, 90))] + [box("tooth", (0.2, 0.34, 0.2), (1.25 + 0.7 * math.cos(math.tau * index / 8), 0, 0.9 + 0.7 * math.sin(math.tau * index / 8)), m["rust"], (0, -45 * index, 0)) for index in range(8)]
    return built + [bar("axle", (1.25, -0.6, 0.9), (1.25, 0.6, 0.9), 0.08, m["iron"], 6)] + [box("bearing", (0.3, 0.16, 0.85), (1.25, side * 0.5, 0.55), m["timber"]) for side in (-1, 1)]


SHAPES = {
    "forge_furnace": forge_furnace,
    "anvil": anvil,
    "quench_trough": quench_trough,
    "weapon_heap": weapon_heap,
    "armour_stand": armour_stand,
    "crucible": crucible,
    "grindstone": grindstone,
    "chain_rack": chain_rack,
    "ingots": ingots,
    "trip_hammer": trip_hammer,
}
