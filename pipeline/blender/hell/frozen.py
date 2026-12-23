"""Cocytus, the frozen lake at the bottom of Hell."""
import math

from solids import bar, box, crystal, lathe, placed, prism, rugged, ship_hull, skull


def ice_spikes(m) -> list:
    spikes = [((0, 0.1, -0.1), 0.36, 2.6, (-4, 4)), ((-0.46, 0.0, -0.1), 0.28, 1.8, (3, -16)), ((0.46, -0.05, -0.1), 0.28, 1.6, (6, 18)), ((0.05, -0.42, -0.1), 0.22, 1.1, (22, 2)), ((-0.35, 0.45, -0.1), 0.24, 1.3, (-18, -10)), ((0.42, 0.42, -0.1), 0.2, 0.9, (-20, 20))]
    return [crystal("spike", at, radius, tall, m["ice"], lean, sides=6, shoulder=0.25) for at, radius, tall, lean in spikes] + [rugged("snow", (1.6, 1.3, 0.4), (0, 0, 0.0), m["snow"], seed=4, roughness=0.1)]


def ice_boulder(m) -> list:
    """A block of ice with snow on top, and a hand's shadow that got no further."""
    built = [rugged("ice", (1.5, 1.25, 1.45), (0, 0, 0.3), m["ice"], seed=6, roughness=0.14), rugged("snow", (1.1, 0.95, 0.35), (0.02, 0.05, 0.96), m["snow"], seed=7, roughness=0.12), rugged("drift", (1.7, 1.5, 0.3), (0, 0, 0.0), m["snow"], seed=8, roughness=0.1)]
    built += [bar("arm", (0.32, -0.4, 0.8), (0.42, -0.75, 1.12), 0.075, m["pale_flesh"]), *(bar("finger", (0.42 + step * 0.05, -0.75, 1.12), (0.38 + step * 0.09, -0.85, 1.32), 0.03, m["pale_flesh"], 4) for step in range(-1, 3))]
    return built


def snow_drift(m) -> list:
    return [rugged("drift", size, at, m["snow"], seed=30 + index, roughness=0.08) for index, (size, at) in enumerate((((1.5, 1.3, 1.3), (0, 0.1, 0.0)), ((1.3, 1.1, 0.8), (-0.95, -0.1, 0.0)), ((1.0, 1.0, 0.95), (0.85, 0.0, 0.0)), ((1.2, 0.9, 0.45), (0.3, -0.65, 0.0))))]


def ice_wall(m) -> list:
    """A pressure ridge: slabs of the lake's ice pushed up on end."""
    slabs = [((-1.6, 0.05, 0.4), (0.95, 0.34, 1.5), (-10, 8, 6)), ((-0.75, -0.08, 0.55), (0.9, 0.36, 1.9), (8, -7, -5)), ((0.1, 0.06, 0.4), (0.95, 0.34, 1.5), (-12, 6, 8)), ((0.9, -0.05, 0.6), (0.85, 0.36, 2.0), (6, -9, -4)), ((1.65, 0.04, 0.35), (0.8, 0.32, 1.3), (-8, 10, 5))]
    return [box("slab", size, at, m["ice"], turn) for at, size, turn in slabs] + [rugged("snow", (1.5, 0.95, 0.45), (x, 0, 0.0), m["snow"], seed=40 + index, roughness=0.1) for index, x in enumerate((-1.3, 0.0, 1.3))]


def frozen_ship(m) -> list:
    """A ship of fools caught in the ice, stern high, its mast broken and its sail in rags."""
    built = ship_hull(m["dark_wood"], m["wood"], length=5.4, width=1.9, tall=1.35)
    built += [box("mast", (0.24, 0.24, 3.4), (0.3, 0, 2.6), m["timber"], (0, 8, 0)), box("yard", (0.14, 2.6, 0.14), (0.45, 0, 3.7), m["timber"], (14, 0, 0)), *(box("rag", (0.05, wide, tall), (0.4, y, 3.7 - tall / 2 + y * 0.24), m["linen"], (14, 4, 0)) for y, wide, tall in ((-0.95, 0.55, 0.9), (-0.35, 0.55, 1.5), (0.25, 0.5, 0.7), (0.9, 0.5, 1.2)))]
    built += [box("cabin", (1.3, 1.5, 0.95), (-1.85, 0, 1.75), m["wood"]), placed(prism("roof", 1.5, 1.8, 0.5, 2.2, m["snow"]), (-1.85, 0, 0)), *(box("window", (0.3, 0.06, 0.34), (x, -0.77, 1.8), m["soul"]) for x in (-2.15, -1.6)), bar("bowsprit", (2.4, 0, 1.6), (3.5, 0, 2.3), 0.09, m["timber"]), *skull((2.75, 0, 1.0), 0.5, m, turn=90)]
    floes = ((1.7, -0.95, 1.1, (24, 8, 12)), (0.5, -1.2, 0.8, (30, -10, -8)), (-0.9, -1.15, 1.2, (26, 6, 4)), (-2.2, -1.1, 0.9, (22, -12, -10)), (1.4, 1.05, 1.0, (-26, 8, -8)), (-0.4, 1.2, 1.2, (-22, -8, 6)), (-1.9, 1.15, 0.9, (-28, 6, 10)))
    built += [box("floe", (1.15, 0.3, tall * 1.5), (x, y, 0.1), m["ice"], turn) for x, y, tall, turn in floes]
    return built + [rugged("snow", (1.6, 1.2, 0.35), (0.9, 0, 1.36), m["snow"], seed=60, roughness=0.1)]


def snowy_tree(m) -> list:
    """A dead tree, snow along its boughs."""
    built = [lathe("trunk", [(0.32, 0.0), (0.18, 0.4), (0.13, 2.2), (0.0, 3.6)], m["bark"], 8), rugged("snow", (1.0, 0.9, 0.3), (0, 0, 0.02), m["snow"], seed=3, roughness=0.1)]
    for step, (turn, base, reach, rise) in enumerate(((10, 1.4, 1.35, 0.8), (130, 1.7, 1.2, 0.9), (250, 1.9, 1.25, 0.7), (70, 2.4, 0.9, 0.8), (190, 2.6, 0.85, 0.7))):
        a = math.radians(turn)
        end = (reach * math.cos(a), reach * math.sin(a), base + rise)
        built += [bar("bough", (0, 0, base), end, 0.09, m["bark"], 6, 0.04), bar("snow", (end[0] * 0.25, end[1] * 0.25, base + rise * 0.25 + 0.09), (end[0] * 0.92, end[1] * 0.92, base + rise * 0.92 + 0.07), 0.075, m["snow"], 5, 0.05)]
    return built


SHAPES = {
    "ice_spikes": ice_spikes,
    "ice_boulder": ice_boulder,
    "snow_drift": snow_drift,
    "ice_wall": ice_wall,
    "frozen_ship": frozen_ship,
    "snowy_tree": snowy_tree,
}
