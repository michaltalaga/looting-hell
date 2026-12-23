"""Places of torment. Those that hold a sinner are made empty, with room for a fighter-sized figure (1.75 m) to be put in
later: a cage to stand in, a cauldron to sit in to the chest, a stake to hang on."""
import math

from solids import bar, box, chain, disc, lathe, placed, ring, rugged, skull, tapered

# How far apart a cage's bars stand, and how thick they are, in metres: thinner ones vanish at the game's size.
BARS_APART = 0.27
BAR = 0.034


def caged(m, half: float, low: float, high: float, at: tuple = (0, 0)) -> list:
    """A square of upright bars round a place, a hoop of flat iron at the top, the middle and the bottom."""
    built = []
    steps = round(2 * half / BARS_APART)
    for step in range(steps + 1):
        along = -half + 2 * half * step / steps
        places = [(along, -half), (along, half)] + ([(-half, along), (half, along)] if 0 < step < steps else [])
        built += [box("bar", (BAR * 2, BAR * 2, high - low), (at[0] + x, at[1] + y, (low + high) / 2), m["iron"]) for x, y in places]
    for z in (low, (low + high) / 2, high):
        built += [box("hoop", (2 * half + 0.12, 0.09, 0.1), (at[0], at[1] + side * half, z), m["rust"]) for side in (-1, 1)]
        built += [box("hoop", (0.09, 2 * half + 0.12, 0.1), (at[0] + side * half, at[1], z), m["rust"]) for side in (-1, 1)]
    return built


def cage(m) -> list:
    """A cage to stand in: 1.4 m square inside, 2.1 m high."""
    built = [box("floor", (1.6, 1.6, 0.14), (0, 0, 0.07), m["dark_wood"]), *caged(m, 0.74, 0.18, 2.3), box("roof", (1.6, 1.6, 0.1), (0, 0, 2.38), m["iron"]), tapered("roof", (1.3, 1.3), (0.2, 0.2), 0.3, (0, 0, 2.42), m["rust"])]
    return built + [box("lock", (0.22, 0.1, 0.26), (0.5, -0.8, 1.24), m["bronze"]), ring("ring", 0.15, 0.06, (0, 0, 2.86), m["iron"], (90, 0, 0), 9)]


def hanging_cage(m) -> list:
    """A gibbet: a tall post with an arm, a man-high cage of iron hung from it, its floor at the height of a man's chest."""
    built = [
        box("foot", (1.3, 0.22, 0.2), (0.75, 0.0, 0.1), m["dark_wood"]),
        box("foot", (0.22, 1.3, 0.2), (0.75, 0.0, 0.1), m["dark_wood"]),
        box("post", (0.24, 0.24, 4.3), (0.75, 0, 2.15), m["timber"]),
        box("arm", (1.9, 0.2, 0.22), (0.0, 0, 4.2), m["timber"]),
        box("brace", (0.95, 0.14, 0.16), (0.4, 0, 3.82), m["timber"], (0, 45, 0)),
        *chain("chain", (-0.55, 0, 4.1), (-0.55, 0, 3.5), m["iron"]),
        lathe("top", [(0.46, 3.05), (0.3, 3.35), (0.0, 3.5)], m["rust"], 8),
        lathe("floor", [(0.0, 1.05), (0.4, 1.05), (0.4, 1.14), (0.0, 1.14)], m["rust"], 8),
    ]
    built[-2].location, built[-1].location = (-0.55, 0, 0), (-0.55, 0, 0)
    for side in range(8):
        a = math.tau * (side + 0.5) / 8
        built.append(box("bar", (BAR * 2, BAR * 2, 1.95), (-0.55 + 0.42 * math.cos(a), 0.42 * math.sin(a), 2.08), m["iron"]))
    return built + [ring("hoop", 0.44, 0.09, (-0.55, 0, z), m["rust"], segments=8) for z in (1.6, 2.5, 3.05)]


def cauldron(m) -> list:
    """A cauldron big enough to boil a sinner in, on three stones over a fire. The stew stands at a sitting man's chest."""
    built = [
        lathe("pot", [(0.0, 0.42), (0.55, 0.45), (0.92, 0.75), (1.02, 1.15), (0.95, 1.5), (1.06, 1.6), (0.98, 1.66), (0.86, 1.56), (0.86, 1.38), (0.0, 1.38)], m["iron"], 16),
        lathe("stew", [(0.0, 1.4), (0.88, 1.4), (0.0, 1.43)], m["blood"], 16),
        *(rugged("bubble", (0.22, 0.22, 0.16), at, m["blood"], seed=index, roughness=0.05) for index, at in enumerate(((0.35, 0.2, 1.42), (-0.3, -0.3, 1.42), (-0.15, 0.42, 1.42)))),
        *(rugged("stone", (0.42, 0.42, 0.6), (0.72 * math.cos(math.radians(turn)), 0.72 * math.sin(math.radians(turn)), 0.24), m["cave_stone"], seed=turn, roughness=0.12) for turn in (30, 150, 270)),
        *(bar("log", (0.62 * math.cos(math.radians(turn)), 0.62 * math.sin(math.radians(turn)), 0.09), (-0.12 * math.cos(math.radians(turn)), -0.12 * math.sin(math.radians(turn)), 0.16), 0.09, m["charred"], 6) for turn in (-30, 90, 205, 340)),
        lathe("coals", [(0.0, 0.0), (0.66, 0.0), (0.4, 0.14), (0.0, 0.2)], m["flame"], 11),
    ]
    return built + [ring("handle", 0.2, 0.07, (side * 1.08, 0, 1.42), m["rust"], (90, 0, 0), 9) for side in (-1, 1)]


def stake(m) -> list:
    """One thick sharpened stake for a sinner to hang on, braced at the foot, its tip bloody."""
    built = [lathe("stake", [(0.15, 0.0), (0.12, 1.9), (0.0, 1.9)], m["bark"], 8), lathe("point", [(0.12, 1.9), (0.09, 2.3), (0.0, 2.75)], m["blood"], 8)]
    for turn in (20, 140, 260):
        a = math.radians(turn)
        built.append(bar("brace", (0.42 * math.cos(a), 0.42 * math.sin(a), 0.0), (0.08 * math.cos(a), 0.08 * math.sin(a), 0.62), 0.065, m["dark_wood"]))
    return built + [rugged("earth", (0.9, 0.9, 0.2), (0, 0, 0.03), m["cave_stone"], seed=8, roughness=0.12)]


def stake_row(m) -> list:
    """A hedge of sharpened stakes leaning at whoever comes, as the Landsknechts plant against horse."""
    built = [bar("log", (-1.45, 0.25, 0.3), (1.45, 0.25, 0.3), 0.13, m["bark"], 8)]
    for step in range(7):
        x = -1.3 + step * 0.43
        built += [bar("stake", (x, 0.55, 0.0), (x + 0.03, -0.32, 0.95), 0.085, m["dark_wood"], 6), bar("point", (x + 0.03, -0.32, 0.95), (x + 0.04, -0.6, 1.25), 0.085, m["wood"] if step % 3 else m["blood"], 6, 0.0)]
    return built + skull((-0.44, -0.56, 1.16), 0.34, m, turn=10)


def breaking_wheel(m) -> list:
    """The wheel sinners are broken on, held up on a pole, chains hanging from its rim."""
    built = [lathe("pole", [(0.15, 0.0), (0.12, 2.5), (0.0, 2.5)], m["timber"], 8), ring("rim", 0.95, 0.15, (0, 0, 2.55), m["dark_wood"], (24, 0, 0), 16), rugged("earth", (0.8, 0.8, 0.24), (0, 0, 0.03), m["cave_stone"], seed=9, roughness=0.12)]
    tilt = math.radians(24)
    def on(reach: float, turn: float, up: float = 0.0) -> tuple:
        x, y = reach * math.cos(turn), reach * math.sin(turn)
        return x, y * math.cos(tilt) - up * math.sin(tilt), 2.55 + y * math.sin(tilt) + up * math.cos(tilt)
    built += [bar("spoke", on(0.0, 0), on(0.9, math.tau * step / 8), 0.055, m["wood"], 5) for step in range(8)]
    built.append(bar("hub", on(0, 0, -0.12), on(0, 0, 0.18), 0.16, m["rust"], 8))
    for turn in (200, 290, 335):
        x, y, z = on(0.95, math.radians(turn))
        built += chain("chain", (x, y, z), (x, y, z - 0.62), m["iron"], 0.13)
    return built


def gallows(m) -> list:
    """A gallows for two on a platform with steps, the nooses empty."""
    built = [box("planks", (2.9, 1.7, 0.12), (0, 0.1, 0.94), m["wood"]), *(box("leg", (0.18, 0.18, 0.9), (x, y, 0.45), m["timber"]) for x in (-1.3, 0, 1.3) for y in (-0.6, 0.8)), *(box("skirt", (2.8, 0.06, 0.16), (0, y, 0.55), m["dark_wood"]) for y in (-0.62, 0.84))]
    built += [box("post", (0.2, 0.2, 2.7), (x, 0.5, 2.3), m["timber"]) for x in (-1.25, 1.25)] + [box("beam", (2.95, 0.2, 0.2), (0, 0.5, 3.7), m["timber"])]
    built += [box("brace", (0.7, 0.12, 0.13), (side * 0.98, 0.5, 3.4), m["timber"], (0, side * 45, 0)) for side in (-1, 1)]
    for x in (-0.5, 0.55):
        built += [box("rope", (0.07, 0.07, 0.75), (x, 0.5, 3.25), m["rope"]), ring("noose", 0.17, 0.07, (x, 0.5, 2.72), m["rope"], (90, 0, 0), 9)]
    return built + [box("step", (0.8, 0.3, 0.08), (0.6, -0.86 - index * 0.28, 0.72 - index * 0.24), m["wood"]) for index in range(3)] + [box("string", (0.08, 1.15, 0.12), (x, -1.12, 0.42), m["dark_wood"], (42, 0, 0)) for x in (0.22, 0.98)]


def stocks(m) -> list:
    """A pillory: a board with holes for a neck and two wrists, on a step."""
    built = [box("step", (1.7, 1.1, 0.22), (0, 0, 0.11), m["dark_wood"]), *(box("post", (0.18, 0.18, 1.9), (x, 0.1, 0.95), m["timber"]) for x in (-0.78, 0.78)), box("board", (1.6, 0.13, 0.52), (0, 0.1, 1.45), m["wood"]), box("split", (1.62, 0.15, 0.05), (0, 0.1, 1.45), m["pitch"]), box("cap", (1.75, 0.24, 0.12), (0, 0.1, 1.93), m["timber"])]
    built += [disc("hole", radius, 0.17, (x, 0.1, 1.45), m["pitch"], 10) for x, radius in ((0, 0.15), (-0.45, 0.085), (0.45, 0.085))]
    for hole in built[-3:]:
        hole.rotation_euler = (math.radians(90), 0, 0)
    return built + [box("lock", (0.16, 0.12, 0.2), (0.7, -0.02, 1.45), m["rust"])]


def rack(m) -> list:
    """The rack: a long frame with a roller and spokes at each end, ropes between."""
    built = [box("rail", (2.6, 0.16, 0.18), (0, side * 0.45, 0.72), m["timber"]) for side in (-1, 1)] + [box("leg", (0.16, 0.16, 0.68), (x, y, 0.34), m["timber"]) for x in (-1.1, 1.1) for y in (-0.45, 0.45)]
    built += [box("slat", (0.16, 0.86, 0.07), (-0.72 + step * 0.36, 0, 0.8), m["wood"]) for step in range(5)]
    for side in (-1, 1):
        x = side * 1.18
        built.append(bar("roller", (x, -0.62, 0.86), (x, 0.62, 0.86), 0.11, m["dark_wood"], 8))
        built += [bar("spoke", (x - 0.36 * math.cos(a), -0.6, 0.86 - 0.36 * math.sin(a)), (x + 0.36 * math.cos(a), -0.6, 0.86 + 0.36 * math.sin(a)), 0.045, m["rust"], 5) for a in (0.5, 2.07)]
        built += [bar("rope", (x, y, 0.95), (side * 0.7, y, 0.9), 0.035, m["rope"], 5) for y in (-0.2, 0.2)]
    return built + [box("stain", (0.7, 0.5, 0.03), (0.1, 0, 0.85), m["blood"])]


def execution_block(m) -> list:
    """A headsman's block with the axe left in it, a basket before it."""
    return [
        lathe("block", [(0.0, 0.0), (0.42, 0.0), (0.36, 0.3), (0.38, 0.62), (0.0, 0.62)], m["bark"], 10),
        lathe("cut", [(0.0, 0.61), (0.33, 0.61), (0.32, 0.65), (0.0, 0.65)], m["wood"], 10),
        box("stain", (0.4, 0.3, 0.03), (-0.02, -0.1, 0.665), m["blood"]),
        box("run", (0.16, 0.04, 0.4), (-0.02, -0.37, 0.45), m["blood"]),
        bar("haft", (0.1, 0.1, 0.8), (0.72, 0.42, 1.32), 0.045, m["dark_wood"]),
        box("axe", (0.4, 0.08, 0.34), (0.02, 0.06, 0.83), m["iron"], (0, 40, 32)),
        placed(lathe("basket", [(0.0, 0.0), (0.2, 0.0), (0.28, 0.32), (0.22, 0.32), (0.18, 0.1), (0.0, 0.1)], m["rope"], 9), (-0.02, -0.74, 0)),
        *skull((-0.02, -0.74, 0.14), 0.3, m, turn=25, lean=-20),
    ]


def iron_maiden(m) -> list:
    """An iron maiden standing open, spikes inside its door, a carved face on top."""
    built = [
        tapered("back", (0.95, 0.12), (0.7, 0.12), 1.75, (0, 0.36, 0.08), m["rust"]),
        *(tapered("side", (0.1, 0.62), (0.1, 0.5), 1.75, (side * 0.44, 0.08, 0.08), m["iron"]) for side in (-1, 1)),
        box("base", (1.1, 0.85, 0.12), (0, 0.06, 0.06), m["iron"]),
        box("inside", (0.72, 0.05, 1.6), (0, 0.29, 0.95), m["pitch"]),
        tapered("shoulders", (0.95, 0.75), (0.5, 0.5), 0.2, (0, 0.06, 1.82), m["iron"]),
        box("face", (0.36, 0.3, 0.44), (0, -0.2, 2.2), m["bronze"]),
        lathe("hood", [(0.0, 1.98), (0.34, 2.0), (0.32, 2.3), (0.2, 2.52), (0.0, 2.6)], m["iron"], 8),
        *(box("eye", (0.1, 0.06, 0.07), (side * 0.09, -0.34, 2.28), m["pitch"]) for side in (-1, 1)),
        box("mouth", (0.18, 0.06, 0.06), (0, -0.34, 2.1), m["pitch"]),
    ]
    for side in (-1, 1):
        built.append(box("door", (0.09, 0.62, 1.62), (side * 0.66, -0.42, 0.92), m["iron"], (0, 0, side * 24)))
        built += [bar("spike", (side * 0.62, -0.3 - 0.22 * (index % 2), 0.45 + index * 0.24), (side * 0.4, -0.38 - 0.22 * (index % 2), 0.45 + index * 0.24), 0.05, m["blood"], 4, 0.0) for index in range(5)]
    return built


def pyre(m) -> list:
    """A pyre laid round a post with chains, the wood alight underneath."""
    built = [box("post", (0.2, 0.2, 2.5), (0, 0, 1.25), m["charred"]), *(ring("chain", 0.17, 0.07, (0, 0, z), m["iron"], (8, 0, 0), 8) for z in (1.25, 1.75)), lathe("embers", [(0.0, 0.0), (0.72, 0.0), (0.5, 0.3), (0.0, 0.42)], m["flame"], 10)]
    for step in range(12):
        a = math.tau * step / 12
        wood = m[("bark", "dark_wood", "charred")[step % 3]]
        built.append(bar("log", (0.92 * math.cos(a), 0.92 * math.sin(a), 0.03), (0.2 * math.cos(a + 0.25), 0.2 * math.sin(a + 0.25), 0.72), 0.085, wood, 6))
    return built


SHAPES = {
    "cage": cage,
    "hanging_cage": hanging_cage,
    "cauldron": cauldron,
    "stake": stake,
    "stake_row": stake_row,
    "breaking_wheel": breaking_wheel,
    "gallows": gallows,
    "stocks": stocks,
    "rack": rack,
    "execution_block": execution_block,
    "iron_maiden": iron_maiden,
    "pyre": pyre,
}
