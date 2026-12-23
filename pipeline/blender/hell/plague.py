"""The plague town: houses nailed shut from outside, and everything the living do to keep the dead away."""
import math
import random

from solids import bar, box, column, crystal, lathe, placed, prism, ring, rugged, skull, tapered


def plague_house(m) -> list:
    """A narrow plastered house, its door and windows nailed shut with planks, a red cross daubed on the door."""
    built = [box("base", (3.0, 2.5, 0.4), (0, 0, 0.2), m["cave_stone"]), box("walls", (2.7, 2.2, 1.9), (0, 0, 1.3), m["plaster"]), box("upper", (3.1, 2.6, 1.5), (0, 0, 2.95), m["plaster"]), prism("roof", 3.6, 3.1, 1.5, 3.68, m["dis_roof"])]
    built += [box("beam", (3.2, 2.7, 0.18), (0, 0, z), m["timber"]) for z in (2.25, 3.65)] + [box("post", (0.18, 2.72, 1.5), (x, 0, 2.95), m["timber"]) for x in (-1.48, 0, 1.48)] + [box("corner", (0.2, 2.3, 1.9), (side * 1.3, 0, 1.3), m["timber"]) for side in (-1, 1)]
    built += [box("door", (0.95, 0.1, 1.55), (-0.45, -1.12, 1.15), m["dark_wood"]), box("cross", (0.17, 0.05, 1.05), (-0.45, -1.2, 1.25), m["blood"]), box("cross", (0.65, 0.05, 0.17), (-0.45, -1.2, 1.42), m["blood"]), box("plank", (1.3, 0.07, 0.17), (-0.45, -1.22, 0.72), m["wood"], (0, 9, 0))]
    for x, z, y in ((0.8, 1.45, -1.12), (-0.75, 2.95, -1.32), (0.75, 2.95, -1.32)):
        built += [box("window", (0.6, 0.08, 0.7), (x, y, z), m["window"]), box("plank", (0.95, 0.07, 0.16), (x, y - 0.06, z + 0.13), m["wood"], (0, 22, 0)), box("plank", (0.95, 0.07, 0.16), (x, y - 0.08, z - 0.12), m["wood"], (0, -17, 0))]
    return built + [box("chimney", (0.5, 0.5, 1.3), (0.95, 0.5, 4.7), m["dis_brick"])] + [box("straw", (0.7, 0.4, 0.2), (0.75, -1.4, 0.1), m["thatch"], (0, 0, 14))]


def lime_pit(m) -> list:
    """A pit of quicklime with a spade in its rim, and the arms and skulls of those it hasn't finished with."""
    rim = [rugged("rim", (0.75, 0.6, 0.4), (1.45 * math.cos(math.radians(a)), 1.1 * math.sin(math.radians(a)), 0.08), m["bark"], seed=a, roughness=0.2) for a in range(0, 360, 30)]
    built = [placed(lathe("lime", [(0.0, 0.0), (1.5, 0.0), (1.45, 0.13), (0.0, 0.16)], m["snow"], 14), (0, 0, 0), (0, 0, 0), (1, 0.76, 1))]
    built += [bar("arm", (-0.55, 0.1, 0.1), (-0.65, 0.0, 0.7), 0.07, m["pale_flesh"], 5), bar("hand", (-0.65, 0.0, 0.7), (-0.5, -0.08, 0.92), 0.06, m["pale_flesh"], 4), bar("leg", (0.75, 0.35, 0.1), (0.95, 0.25, 0.62), 0.09, m["old_bone"], 5)]
    return rim + built + skull((0.15, -0.35, 0.12), 0.38, m, turn=20, lean=-12) + skull((-0.2, 0.5, 0.12), 0.34, m, turn=-35) + [bar("spade", (1.35, -0.6, 0.1), (1.05, -0.35, 1.4), 0.05, m["wood"], 5), box("blade", (0.3, 0.06, 0.4), (1.4, -0.65, 0.22), m["iron"], (-12, -12, 0)), box("grip", (0.3, 0.06, 0.07), (1.04, -0.34, 1.42), m["wood"])]


def coffin_stack(m) -> list:
    """Six cheap coffins stacked for collection, the top one's lid slipped off its owner."""
    built = []
    for level, count in enumerate((3, 2, 1)):
        for index in range(count):
            x, z = (index - (count - 1) / 2) * 0.86, level * 0.48
            built += [tapered("coffin", (0.6, 1.95), (0.78, 2.1), 0.42, (x, 0, z), m["wood" if (index + level) % 2 else "dark_wood"]), box("lid", (0.8, 2.12, 0.07), (x, 0, z + 0.44), m["timber"])]
            if level < 2:
                built += [box("cross", (0.08, 0.04, 0.28), (x, -1.06, z + 0.22), m["linen"]), box("cross", (0.22, 0.04, 0.08), (x, -1.06, z + 0.27), m["linen"])]
    built += [box("slipped", (0.78, 2.05, 0.07), (0.42, -0.1, 1.55), m["wood"], (0, 28, 8)), rugged("shroud", (0.5, 1.6, 0.35), (-0.05, 0.1, 1.42), m["linen"], seed=5, roughness=0.08), bar("arm", (-0.2, -0.5, 1.45), (-0.6, -0.75, 1.1), 0.06, m["old_bone"], 5)]
    return built + skull((-0.05, -0.8, 1.4), 0.36, m, lean=-10)


def plague_flag(m) -> list:
    """A yellow quarantine flag on a crooked pole, a black skull on it, its rope hung with bells."""
    built = [bar("pole", (0, 0.1, 0), (0.12, 0.05, 3.5), 0.08, m["timber"], 6, 0.05), bar("yard", (-0.75, 0, 3.15), (0.85, 0, 3.25), 0.05, m["timber"], 5), rugged("stones", (0.95, 0.85, 0.4), (0, 0.1, 0.08), m["cave_stone"], seed=14)]
    built += [tapered("flag", (1.15, 0.06), (1.35, 0.06), 1.5, (0.05, -0.05, 1.68), m["sulphur"]), tapered("tear", (0.1, 0.05), (0.42, 0.06), 0.42, (-0.28, -0.05, 1.3), m["sulphur"]), tapered("tear", (0.08, 0.05), (0.36, 0.06), 0.3, (0.36, -0.05, 1.42), m["sulphur"])]
    built += [box("skull", (0.6, 0.04, 0.46), (0.05, -0.1, 2.62), m["pitch"]), box("jaw", (0.34, 0.04, 0.22), (0.05, -0.1, 2.32), m["pitch"]), *(box("eye", (0.14, 0.04, 0.15), (0.05 + side * 0.14, -0.13, 2.6), m["sulphur"]) for side in (-1, 1))]
    built += [box("bone", (0.95, 0.04, 0.1), (0.05, -0.1, 2.02), m["pitch"], (0, side * 24, 0)) for side in (-1, 1)]
    return built + [placed(lathe("bell", [(0.0, 0.0), (0.13, 0.0), (0.09, 0.16), (0.0, 0.2)], m["bronze"], 7), (x, 0, 2.9), (0, 0, 0)) for x in (-0.72, 0.84)]


def smoke_pot(m) -> list:
    """An iron pot on three legs, burning herbs against the bad air, the bundles waiting beside it."""
    built = [bar("leg", (0.62 * math.cos(math.radians(a)), 0.62 * math.sin(math.radians(a)), 0), (0.34 * math.cos(math.radians(a)), 0.34 * math.sin(math.radians(a)), 0.85), 0.06, m["iron"], 5) for a in (30, 150, 270)]
    built += [placed(lathe("pot", [(0.0, 0.0), (0.34, 0.05), (0.52, 0.3), (0.46, 0.55), (0.4, 0.55), (0.0, 0.42)], m["iron"], 10), (0, 0, 0.72)), ring("rim", 0.48, 0.09, (0, 0, 1.26), m["rust"], segments=10), rugged("embers", (0.75, 0.75, 0.3), (0, 0, 1.2), m["flame"], seed=4)]
    built += [bar("twig", (0.2 * math.cos(a), 0.2 * math.sin(a), 1.15), (0.42 * math.cos(a), 0.42 * math.sin(a), 1.75), 0.04, m["leaves"], 4, 0.02) for a in (0.4, 1.7, 2.9, 4.1, 5.3)]
    for x, y, turn in ((0.95, -0.25, 20), (1.05, 0.15, -30), (-0.95, -0.2, 70)):
        built += [placed(lathe("bundle", [(0.06, 0.0), (0.1, 0.25), (0.2, 0.6), (0.0, 0.62)], m["leaves"], 6), (x, y, 0.12), (78, 0, turn)), ring("string", 0.1, 0.05, (x, y, 0.14), m["rope"], (78, 0, turn), 6)]
    return built


def beaked_doctor(m) -> list:
    """The statue of a plague doctor: a black coat to the ground, the beak, the hat, and a cane to poke the patients with."""
    built = [column("plinth", (0, 0, 0), 0.85, 0.42, m["cave_stone"], 8, 22), column("step", (0, 0, 0.42), 0.68, 0.16, m["stone"], 8, 22), placed(lathe("coat", [(0.6, 0.0), (0.5, 0.5), (0.36, 1.15), (0.42, 1.55), (0.2, 1.75), (0.0, 1.76)], m["dis_roof"], 9), (0, 0.05, 0.58))]
    built += [rugged("cowl", (0.52, 0.54, 0.6), (0, 0.0, 2.45), m["pitch"], seed=6, roughness=0.04), bar("beak", (0, -0.15, 2.5), (0, -0.78, 2.2), 0.17, m["bone"], 7, 0.03), column("brim", (0, 0.02, 2.68), 0.52, 0.07, m["pitch"], 10), column("hat", (0, 0.02, 2.7), 0.27, 0.42, m["pitch"], 9), ring("band", 0.28, 0.08, (0, 0.02, 2.8), m["red_cloth"], segments=9)]
    built += [placed(lathe("glass", [(0.1, 0.0), (0.09, 0.05), (0.0, 0.06)], m["soul"], 7), (side * 0.16, -0.2, 2.56), (90, 0, side * 25)) for side in (-1, 1)]
    built += [bar("arm", (0.36, 0.0, 2.05), (0.68, -0.35, 1.62), 0.13, m["dis_roof"], 6), bar("cane", (0.72, -0.42, 0.58), (0.68, -0.38, 1.95), 0.045, m["wood"], 5), rugged("knob", (0.15, 0.15, 0.15), (0.68, -0.38, 2.0), m["gold"], seed=1, roughness=0.03), bar("arm", (-0.36, 0.0, 2.05), (-0.42, -0.42, 1.7), 0.13, m["dis_roof"], 6), box("book", (0.32, 0.12, 0.4), (-0.38, -0.5, 1.75), m["blood"], (-18, 0, 0))]
    return built


def quarantine_fence(m) -> list:
    """A length of barricade: planks nailed over crossed beams, a rope of rags and bells along its top."""
    rng = random.Random(8)
    built = []
    for x in (-1.15, 1.15):
        built += [bar("beam", (x - 0.35, -0.3, 0), (x + 0.3, 0.2, 1.65), 0.085, m["timber"], 5), bar("beam", (x + 0.35, -0.3, 0), (x - 0.3, 0.2, 1.65), 0.085, m["timber"], 5)]
    for z in (0.4, 0.78, 1.14):
        built.append(box("plank", (3.35, 0.09, 0.26), (0, -0.14 + z * 0.12, z), m["wood" if z != 0.78 else "dark_wood"], (0, rng.uniform(-4, 4), 0)))
    built.append(bar("rope", (-1.65, 0.1, 1.42), (1.65, 0.1, 1.42), 0.035, m["rope"], 4))
    for index, x in enumerate((-1.35, -0.7, -0.1, 0.5, 1.2)):
        built.append(tapered("rag", (0.12, 0.04), (0.24, 0.05), 0.42, (x, 0.06, 1.02), m[("linen", "sulphur", "blood")[index % 3]]) if index % 2 == 0 else placed(lathe("bell", [(0.0, 0.0), (0.11, 0.0), (0.07, 0.15), (0.0, 0.18)], m["bronze"], 7), (x, 0.06, 1.2)))
    return built + [box("sign", (0.75, 0.06, 0.55), (0.1, -0.22, 0.8), m["linen"], (0, 5, 0)), box("cross", (0.5, 0.04, 0.1), (0.1, -0.27, 0.8), m["blood"], (0, 50, 0)), box("cross", (0.5, 0.04, 0.1), (0.1, -0.27, 0.8), m["blood"], (0, -40, 0))]


def rat_heap(m) -> list:
    """The rats nobody caught: a squirming heap of them, tails out, red eyes in the dark."""
    rng = random.Random(12)
    built = [rugged("heap", (1.7, 1.4, 0.8), (0, 0.05, 0.2), m["bark"], seed=33, roughness=0.12)]
    spots = [(-0.8, -0.45, 0.16, -20), (0.0, -0.75, 0.16, 10), (0.75, -0.5, 0.16, 35), (-0.45, -0.3, 0.55, -40), (0.4, -0.3, 0.56, 25), (0.0, 0.05, 0.82, -10), (-0.95, 0.3, 0.16, -100), (0.95, 0.25, 0.18, 95), (0.1, 0.55, 0.55, 160)]
    for index, (x, y, z, turn) in enumerate(spots):
        a = math.radians(turn)
        ahead = (math.sin(a), -math.cos(a))
        coat = m[("charred", "timber", "cave_stone")[index % 3]]
        built += [placed(lathe("body", [(0.0, -0.36), (0.15, -0.24), (0.21, 0.02), (0.12, 0.26), (0.03, 0.45), (0.0, 0.46)], coat, 7), (x, y, z), (90, 0, turn)), bar("tail", (x - ahead[0] * 0.3, y - ahead[1] * 0.3, z), (x - ahead[0] * 0.75 + rng.uniform(-0.15, 0.15), y - ahead[1] * 0.75, z + 0.05), 0.04, m["flesh"], 4, 0.015)]
        for side in (-1, 1):
            across = (math.cos(a) * side, math.sin(a) * side)
            built += [box("ear", (0.09, 0.04, 0.1), (x + ahead[0] * 0.2 + across[0] * 0.1, y + ahead[1] * 0.2 + across[1] * 0.1, z + 0.17), m["flesh"], (0, 0, turn)), box("eye", (0.05, 0.05, 0.05), (x + ahead[0] * 0.33 + across[0] * 0.07, y + ahead[1] * 0.33 + across[1] * 0.07, z + 0.09), m["red_window"], (0, 0, turn))]
    return built


SHAPES = {shape.__name__: shape for shape in (plague_house, lime_pit, coffin_stack, plague_flag, smoke_pot, beaked_doctor, quarantine_fence, rat_heap)}
