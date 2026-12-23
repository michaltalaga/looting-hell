"""The mines under Hell, where the greedy dig for gold they may not keep."""
import math

from mathutils import Vector

from solids import bar, box, chain, disc, lathe, placed, ring, rugged, skull, tapered


def mine_mouth(m) -> list:
    """A timbered way into the rock, dark inside, a skull and a lantern over it."""
    built = [rugged("hill", (4.6, 2.6, 4.6), (0, 0.75, 0.3), m["cave_stone"], seed=22, roughness=0.12), rugged("rock", (1.6, 1.5, 1.7), (-1.9, -0.2, 0.2), m["cave_stone"], seed=23), rugged("rock", (1.4, 1.3, 1.3), (1.95, -0.3, 0.15), m["cave_stone"], seed=24)]
    built += [box("dark", (1.7, 0.6, 1.9), (0, -0.5, 0.95), m["pitch"]), *(box("post", (0.28, 0.3, 2.1), (side * 0.95, -0.78, 1.05), m["timber"], (0, side * -4, 0)) for side in (-1, 1)), box("lintel", (2.6, 0.36, 0.32), (0, -0.8, 2.22), m["dark_wood"], (0, 2, 0))]
    built += [box("brace", (0.7, 0.2, 0.18), (side * 0.66, -0.82, 1.86), m["timber"], (0, side * 45, 0)) for side in (-1, 1)] + skull((0, -0.95, 2.36), 0.56, m, horns=True)
    return built + [box("lamp", (0.2, 0.2, 0.28), (1.2, -1.0, 1.85), m["lamp_glass"]), box("cap", (0.28, 0.28, 0.08), (1.2, -1.0, 2.04), m["iron"]), *(box("rail", (0.09, 1.1, 0.09), (side * 0.36, -1.15, 0.07), m["rust"]) for side in (-1, 1)), *(box("sleeper", (1.1, 0.18, 0.08), (0, -0.8 - index * 0.4, 0.03), m["dark_wood"]) for index in range(3))]


def ore_cart(m) -> list:
    """An iron-bound cart on a bit of track, heaped with gold ore."""
    built = [box("rail", (2.4, 0.09, 0.1), (0, side * 0.4, 0.11), m["rust"]) for side in (-1, 1)] + [box("sleeper", (0.2, 1.2, 0.1), (x, 0, 0.05), m["dark_wood"]) for x in (-0.95, -0.32, 0.32, 0.95)]
    built += [placed(disc("wheel", 0.24, 0.1, (0, 0, 0), m["iron"], 10), (sx * 0.45, sy * 0.42, 0.4), (0, 90, 90)) for sx in (-1, 1) for sy in (-1, 1)]
    built += [tapered("tub", (1.2, 0.72), (1.6, 1.0), 0.75, (0, 0, 0.5), m["wood"]), box("band", (1.7, 1.08, 0.12), (0, 0, 1.24), m["iron"]), box("band", (1.42, 0.92, 0.1), (0, 0, 0.8), m["iron"])]
    return built + [rugged("ore", (0.62, 0.58, 0.5), at, m[name], seed=index, roughness=0.2) for index, (at, name) in enumerate((((-0.42, 0.1, 1.32), "cave_stone"), ((0.05, -0.12, 1.42), "gold"), ((0.5, 0.12, 1.32), "cave_stone"), ((0.1, 0.26, 1.36), "cave_stone"), ((0.46, -0.22, 1.32), "gold")))]


def rails(m) -> list:
    """Four metres of mine track, to lay end to end."""
    return [box("bed", (4.0, 1.5, 0.05), (0, 0, 0.025), m["cave_stone"]), *(box("sleeper", (0.24, 1.36, 0.1), (-1.75 + index * 0.5, 0, 0.08), m["dark_wood"], (0, 0, (-4, 3, 0, 5)[index % 4])) for index in range(8)), *(box("rail", (4.0, 0.1, 0.12), (0, side * 0.42, 0.18), m["rust"]) for side in (-1, 1))]


def windlass(m) -> list:
    """A windlass over a square shaft, a bucket on its rope; the shaft glows from far below."""
    built = [box("curb", (2.0, 0.3, 0.5), (0, side * 0.85, 0.25), m["timber"]) for side in (-1, 1)] + [box("curb", (0.3, 1.5, 0.5), (side * 0.85, 0, 0.25), m["dark_wood"]) for side in (-1, 1)] + [box("shaft", (1.5, 1.5, 0.06), (0, 0, 0.1), m["pitch"]), box("deep", (0.7, 0.7, 0.05), (0, 0, 0.14), m["lava"])]
    for side in (-1, 1):
        built += [bar("leg", (side * 0.95, -0.7, 0.4), (side * 0.9, 0, 2.0), 0.09, m["timber"], 5), bar("leg", (side * 0.95, 0.7, 0.4), (side * 0.9, 0, 2.0), 0.09, m["timber"], 5)]
    built += [bar("drum", (-0.95, 0, 1.9), (0.95, 0, 1.9), 0.17, m["wood"], 8), ring("rope", 0.17, 0.12, (0.0, 0, 1.9), m["rope"], (0, 90, 0), 8), bar("rope", (0, -0.16, 1.9), (0, -0.16, 1.25), 0.04, m["rope"], 5)]
    built += [lathe("bucket", [(0.22, 0.75), (0.28, 1.15), (0.0, 1.15)], m["wood"], 8), ring("hoop", 0.27, 0.07, (0, -0.16, 1.05), m["iron"], segments=8)]
    built[-2].location = (0, -0.16, 0)
    return built + [bar("crank", (0.95, 0, 1.9), (1.2, 0, 1.9), 0.05, m["iron"], 5), bar("crank", (1.2, 0, 1.9), (1.2, -0.3, 1.55), 0.05, m["iron"], 5), bar("crank", (1.2, -0.3, 1.55), (1.45, -0.3, 1.55), 0.06, m["wood"], 5)]


def gold_vein(m) -> list:
    """A rock split open, its gold showing, pickaxes left in it."""
    built = [rugged("rock", (2.4, 1.8, 2.7), (0, 0.1, 0.25), m["cave_stone"], seed=41, roughness=0.16), rugged("rock", (1.2, 1.1, 1.1), (1.05, -0.35, 0.15), m["cave_stone"], seed=42), rugged("rock", (1.0, 0.9, 0.8), (-1.0, -0.4, 0.1), m["cave_stone"], seed=43)]
    built += [rugged("gold", size, at, m["gold"], seed=60 + index, roughness=0.16) for index, (at, size) in enumerate((((-0.55, -0.62, 0.55), (0.42, 0.4, 0.4)), ((-0.3, -0.68, 0.85), (0.4, 0.36, 0.42)), ((-0.05, -0.62, 1.12), (0.42, 0.36, 0.36)), ((0.25, -0.5, 1.35), (0.36, 0.34, 0.36)), ((1.1, -0.8, 0.35), (0.36, 0.3, 0.3)), ((-1.0, -0.8, 0.2), (0.3, 0.24, 0.24))))]
    for x, z, lean in ((0.55, 1.05, 34), (0.2, 0.55, -30)):
        end = (x + math.sin(math.radians(lean)) * 0.8, -1.25, z - 0.35)
        built += [bar("handle", (x, -0.72, z), end, 0.05, m["wood"], 5), bar("pick", (x - 0.32, -0.74, z + 0.02), (x, -0.76, z + 0.1), 0.02, m["iron"], 4, 0.07), bar("pick", (x + 0.32, -0.74, z + 0.02), (x, -0.76, z + 0.1), 0.02, m["iron"], 4, 0.07)]
    return built


def pit_props(m) -> list:
    """Two frames of heavy timber holding up nothing any more, a slab of roof still on them."""
    built = []
    for y in (-0.6, 0.6):
        built += [box("post", (0.24, 0.24, 2.3), (side * 1.05, y, 1.15), m["timber"], (0, side * (-3 if y < 0 else 4), 0)) for side in (-1, 1)] + [box("cap", (2.7, 0.28, 0.26), (0, y, 2.42), m["dark_wood"], (0, 3 if y < 0 else -2, 0))]
    return built + [rugged("roof", (2.5, 1.9, 0.9), (0.1, 0, 2.7), m["cave_stone"], seed=44, roughness=0.12), rugged("fall", (0.8, 0.7, 0.6), (0.35, 0.05, 0.1), m["cave_stone"], seed=45), rugged("fall", (0.5, 0.45, 0.4), (-0.3, -0.35, 0.06), m["cave_stone"], seed=46), *chain("chain", (-0.6, -0.6, 2.3), (-0.6, -0.6, 1.4), m["iron"], 0.2)]


def tool_barrel(m) -> list:
    """A barrel of picks and shovels, a helmet with a candle on it hung on one."""
    built = [lathe("barrel", [(0.42, 0.0), (0.5, 0.3), (0.5, 0.6), (0.42, 0.9), (0.36, 0.9), (0.36, 0.8), (0.0, 0.8)], m["wood"], 10), ring("hoop", 0.49, 0.08, (0, 0, 0.22), m["rust"], segments=10), ring("hoop", 0.49, 0.08, (0, 0, 0.68), m["rust"], segments=10)]
    for x, y, lean, tall in ((-0.15, 0.08, -14, 1.75), (0.18, 0.1, 16, 1.85), (0.0, -0.14, 3, 1.95)):
        top = (x + math.sin(math.radians(lean)) * (tall - 0.7), y, tall)
        built.append(bar("handle", (x, y, 0.7), top, 0.05, m["timber"], 5))
        built += [box("blade", (0.34, 0.07, 0.42), (top[0], y, tall + 0.14), m["iron"], (0, lean, 0))] if lean == 16 else [bar("pick", (top[0] + s * 0.42, y, tall - 0.1), (top[0], y, tall + 0.03), 0.02, m["iron"], 4, 0.08) for s in (-1, 1)]
    return built + [lathe("helmet", [(0.3, 0.0), (0.22, 0.08), (0.2, 0.2), (0.0, 0.3)], m["rust"], 9, at=Vector((0.62, -0.4, 0))), bar("candle", (0.62, -0.55, 0.22), (0.62, -0.55, 0.4), 0.05, m["wax"], 5), bar("flame", (0.62, -0.55, 0.4), (0.62, -0.55, 0.58), 0.05, m["flame"], 5, 0.01)]


SHAPES = {
    "mine_mouth": mine_mouth,
    "ore_cart": ore_cart,
    "rails": rails,
    "windlass": windlass,
    "gold_vein": gold_vein,
    "pit_props": pit_props,
    "tool_barrel": tool_barrel,
}
