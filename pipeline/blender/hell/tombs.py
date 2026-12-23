"""The burning tombs of the heretics (Inferno, canto 10), and the graves round them."""
import math

from solids import bar, box, column, lathe, prism, ring, skull, tapered


def open_tomb(m) -> list:
    """A stone chest of a tomb, fire inside, its lid pushed aside and leaning on it."""
    built = [box("foot", (2.3, 1.2, 0.18), (0, 0, 0.09), m["cave_stone"])]
    built += [box("side", (2.1, 0.17, 0.75), (0, side * 0.43, 0.55), m["marble"]) for side in (-1, 1)]
    built += [box("end", (0.17, 1.03, 0.75), (side * 0.97, 0, 0.55), m["marble"]) for side in (-1, 1)]
    built += [box("rim", (2.22, 0.24, 0.1), (0, side * 0.43, 0.95), m["marble"]) for side in (-1, 1)]
    built += [box("rim", (0.24, 1.1, 0.1), (side * 0.99, 0, 0.95), m["marble"]) for side in (-1, 1)]
    built.append(box("embers", (1.8, 0.72, 0.1), (0, 0, 0.72), m["flame"]))
    built += [box("panel", (0.42, 0.06, 0.4), (x, -0.52, 0.52), m["cave_stone"]) for x in (-0.62, 0, 0.62)]
    return built + [box("lid", (2.2, 0.16, 1.15), (0.18, 0.86, 0.52), m["cave_stone"], (-24, 0, 4))]


def tombstone(m) -> list:
    """A leaning headstone with a skull cut in it, a slab with a cross before it."""
    stone = box("stone", (0.8, 0.2, 0.95), (0, 0.55, 0.45), m["marble"], (-6, 0, 3))
    top = lathe("arch", [(0.0, -0.1), (0.4, -0.1), (0.4, 0.1), (0.0, 0.1)], m["marble"], 14)
    top.location, top.rotation_euler = (-0.05, 0.6, 0.92), (math.radians(84), 0, math.radians(3))
    return [stone, top, *skull((-0.04, 0.46, 0.55), 0.34, m, mat="old_bone"), box("slab", (0.95, 1.55, 0.16), (0, -0.35, 0.08), m["cave_stone"], (0, 0, -2)), box("cross", (0.14, 0.9, 0.06), (0, -0.35, 0.17), m["marble"]), box("cross", (0.5, 0.14, 0.06), (0, -0.15, 0.17), m["marble"])]


def mausoleum(m) -> list:
    """A small house for the dead: a black iron door between two columns, a flame over it."""
    built = [
        box("step", (3.6, 3.6, 0.2), (0, 0, 0.1), m["cave_stone"]),
        box("step", (3.3, 3.3, 0.2), (0, 0, 0.3), m["marble"]),
        box("walls", (2.8, 2.6, 2.4), (0, 0.15, 1.6), m["marble"]),
        box("cornice", (3.2, 3.2, 0.22), (0, 0, 2.9), m["cave_stone"]),
        prism("roof", 3.3, 3.2, 0.95, 3.0, m["dis_roof"]),
        prism("gable", 3.36, 2.6, 0.7, 3.02, m["marble"]),
        box("doorway", (1.15, 0.12, 1.8), (0, -1.16, 1.3), m["pitch"]),
        box("grate", (0.08, 0.1, 1.8), (0, -1.24, 1.3), m["rust"]),
        *(box("grate", (0.07, 0.1, 1.8), (x, -1.24, 1.3), m["rust"]) for x in (-0.42, -0.21, 0.21, 0.42)),
        *(box("grate", (1.1, 0.1, 0.08), (0, -1.25, z), m["rust"]) for z in (0.75, 1.75)),
        *skull((0, -1.5, 2.32), 0.5, m),
    ]
    for side in (-1, 1):
        x = side * 1.2
        built += [box("base", (0.5, 0.5, 0.16), (x, -1.38, 0.48), m["cave_stone"]), lathe("column", [(0.0, 0.5), (0.2, 0.5), (0.16, 2.6), (0.24, 2.8), (0.0, 2.8)], m["marble"], 9), box("light", (0.12, 0.1, 0.5), (side * 1.42, -0.5, 1.9), m["soul"])]
        built[-2].location = (x, -1.38, 0)
    return built


def coffin(m) -> list:
    """A plain coffin, its lid slid off."""
    def shell(length: float, width: float, z0: float, tall: float, mat, at: tuple = (0, 0), turn: float = 0):
        half = length / 2
        outline = [(-half, -width * 0.32), (-half * 0.4, -width / 2), (half, -width * 0.28), (half, width * 0.28), (-half * 0.4, width / 2), (-half, width * 0.32)]
        a = math.radians(turn)
        sides = []
        for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
            sides.append(((x0 + x1) / 2, (y0 + y1) / 2, math.hypot(x1 - x0, y1 - y0), math.degrees(math.atan2(y1 - y0, x1 - x0))))
        built = [box("board", (long + 0.04, 0.07, tall), (at[0] + x * math.cos(a) - y * math.sin(a), at[1] + x * math.sin(a) + y * math.cos(a), z0 + tall / 2), mat, (0, 0, lie + turn)) for x, y, long, lie in sides]
        return built
    lid = [box("lid", (1.35, 0.56, 0.08), (0.12, -0.5, 0.36), m["wood"], (-52, 0, 6)), box("lid", (0.62, 0.42, 0.08), (-0.8, -0.58, 0.36), m["wood"], (-52, 0, 6)), box("cross", (0.7, 0.1, 0.1), (-0.12, -0.55, 0.38), m["iron"], (-52, 0, 6))]
    return shell(2.0, 0.78, 0.0, 0.5, m["dark_wood"]) + [box("floor", (1.8, 0.55, 0.12), (0.05, 0, 0.2), m["pitch"]), *skull((-0.62, 0.0, 0.24), 0.3, m, turn=-90, lean=-60), *(box("ribs", (0.06, 0.34, 0.06), (x, 0, 0.32), m["bone"]) for x in (-0.25, -0.1, 0.05, 0.2)), bar("spine", (-0.4, 0, 0.29), (0.6, 0, 0.29), 0.04, m["bone"]), *lid]


def iron_fence(m) -> list:
    """Railings between two stone posts, a spike on each."""
    built = [box("rail", (2.7, 0.07, 0.08), (0, 0, z), m["iron"]) for z in (0.25, 1.05)]
    for step in range(9):
        x = -1.2 + step * 0.3
        built += [box("bar", (0.06, 0.06, 1.25), (x, 0, 0.65), m["iron"]), bar("spike", (x, 0, 1.25), (x, 0, 1.5), 0.07, m["rust"], 4, 0.0)]
    for side in (-1, 1):
        built += [box("post", (0.34, 0.34, 1.35), (side * 1.45, 0, 0.67), m["cave_stone"]), tapered("cap", (0.46, 0.46), (0.1, 0.1), 0.25, (side * 1.45, 0, 1.33), m["marble"])]
    return built


def candles(m) -> list:
    """A crowd of fat candles run together on a skull and a slab."""
    built = [column("slab", (0, 0, 0), 0.62, 0.12, m["cave_stone"], 8), *skull((0.02, -0.12, 0.1), 0.42, m)]
    stems = [(-0.36, 0.05, 0.55, 0.09), (-0.2, 0.28, 0.75, 0.1), (0.1, 0.34, 0.95, 0.1), (0.38, 0.12, 0.6, 0.09), (0.34, -0.26, 0.32, 0.08), (-0.38, -0.26, 0.28, 0.08), (0.02, 0.06, 0.72, 0.08)]
    for x, y, tall, radius in stems:
        built += [lathe("candle", [(0.0, 0.1), (radius * 1.4, 0.1), (radius, 0.2), (radius, tall), (0.0, tall)], m["wax"], 7), bar("flame", (x, y, tall), (x, y, tall + 0.18), 0.045, m["flame"], 5, 0.0)]
        built[-2].location = (x, y, 0)
    return built


def urn(m) -> list:
    """An urn of ashes on a plinth, its flame the green of a soul."""
    return [
        box("plinth", (0.7, 0.7, 0.55), (0, 0, 0.28), m["cave_stone"]),
        box("cap", (0.82, 0.82, 0.12), (0, 0, 0.6), m["marble"]),
        lathe("urn", [(0.0, 0.66), (0.17, 0.66), (0.12, 0.76), (0.33, 1.08), (0.3, 1.32), (0.18, 1.42), (0.27, 1.5), (0.2, 1.5), (0.0, 1.44)], m["bronze"], 12),
        lathe("glow", [(0.0, 1.47), (0.2, 1.48), (0.0, 1.52)], m["soul"], 10),
        *(ring("handle", 0.12, 0.05, (side * 0.36, 0, 1.2), m["bronze"], (90, 0, 0), 8) for side in (-1, 1)),
    ]


SHAPES = {
    "open_tomb": open_tomb,
    "tombstone": tombstone,
    "mausoleum": mausoleum,
    "coffin": coffin,
    "iron_fence": iron_fence,
    "candles": candles,
    "urn": urn,
}
