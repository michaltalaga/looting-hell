"""The burning waste: basalt, obsidian, lava and sulphur."""
import math
import random

from solids import bar, column, crystal, lathe, rugged, skull


def basalt_columns(m) -> list:
    """Six-sided columns packed together, tallest at the back, as cooled lava stands."""
    rng = random.Random(5)
    built = []
    for row in range(4):
        for place in range(4 - row % 2):
            x = (place - (3 - row % 2) / 2) * 0.56
            y = (row - 1.5) * 0.49
            tall = 0.5 + row * 0.55 - abs(x) * 0.35 + rng.uniform(-0.25, 0.35)
            built.append(column("column", (x, y, -0.1), 0.315, max(0.35, tall), m["basalt"], turn=30))
    return built


def obsidian_shards(m) -> list:
    shards = [((0, 0.1, -0.1), 0.34, 2.5, (-6, 5)), ((-0.42, -0.05, -0.1), 0.26, 1.7, (4, -20)), ((0.42, 0.0, -0.1), 0.24, 1.4, (8, 24)), ((0.08, -0.4, -0.1), 0.2, 1.0, (24, 4)), ((-0.2, 0.45, -0.1), 0.22, 1.2, (-22, -8))]
    return [crystal("shard", at, radius, tall, m["obsidian"], lean, sides=5, shoulder=0.45) for at, radius, tall, lean in shards]


def lava_pool(m) -> list:
    """A pool of molten rock in a rim of cooled crust: low enough to see across, no place to stand."""
    rng = random.Random(9)
    built = [lathe("pool", [(0.0, 0.0), (1.06, 0.0), (1.06, 0.1), (0.0, 0.1)], m["lava"], 18)]
    for step in range(15):
        turn = math.tau * step / 15
        reach = 1.12 + rng.uniform(-0.07, 0.07)
        built.append(rugged("rim", (rng.uniform(0.42, 0.6), rng.uniform(0.3, 0.42), rng.uniform(0.34, 0.62)), (reach * math.cos(turn), reach * math.sin(turn), 0.06), m["basalt"], seed=step))
    return built


def lava_vent(m) -> list:
    """A small cone of slag with lava in its mouth and running down its side."""
    built = [lathe("cone", [(1.0, 0.0), (0.78, 0.35), (0.5, 0.95), (0.36, 1.3), (0.24, 1.28), (0.2, 1.1), (0.0, 1.1)], m["basalt"], 11), lathe("mouth", [(0.0, 1.16), (0.26, 1.16), (0.0, 1.2)], m["lava"], 11)]
    for turn, reach in ((-80, 1.0), (-70, 0.75), (35, 0.9)):
        a = math.radians(turn)
        way = (math.cos(a), math.sin(a))
        points = [(0.3, 1.3), (0.52, 0.98), (0.8, 0.38), (1.02, 0.03)]
        for (r0, z0), (r1, z1) in zip(points, points[1:]):
            if r0 < reach:
                built.append(bar("run", (way[0] * r0, way[1] * r0, z0), (way[0] * r1, way[1] * r1, z1), 0.09, m["lava"], 5))
    return built + [rugged("slag", (0.6, 0.5, 0.4), (0.75, 0.5, 0.08), m["basalt"], seed=4), rugged("slag", (0.5, 0.45, 0.36), (-0.8, 0.3, 0.08), m["basalt"], seed=6)]


def lava_rock(m) -> list:
    """A boulder split by glowing cracks: two halves with the heat between them."""
    return [rugged("half", (0.85, 1.1, 1.3), (-0.4, 0, 0.32), m["basalt"], seed=3), rugged("half", (0.8, 1.05, 1.05), (0.42, 0.04, 0.24), m["basalt"], seed=8), rugged("heat", (0.9, 0.86, 0.95), (0.02, 0, 0.24), m["lava"], seed=2, roughness=0.05)]


def sulphur_crystals(m) -> list:
    built = [rugged("crust", (1.3, 1.1, 0.4), (0, 0, 0.02), m["basalt"], seed=12)]
    rng = random.Random(3)
    for step in range(9):
        turn = math.tau * step / 9 + rng.uniform(-0.2, 0.2)
        reach = 0.12 if step % 3 == 0 else 0.4
        lean = 10 + reach * 60
        built.append(crystal("crystal", (reach * math.cos(turn), reach * math.sin(turn), 0.05), rng.uniform(0.1, 0.16), rng.uniform(0.5, 1.0) + (0.4 - reach), m["sulphur"], (lean * -math.sin(turn), lean * math.cos(turn)), sides=5))
    return built


def bone_field(m) -> list:
    """Old bones half buried: a skull, ribs and long bones."""
    built = skull((-0.35, -0.2, 0.0), 0.42, m, turn=-20, lean=-14)
    for step in range(4):
        x = 0.18 + step * 0.17
        tall = 0.62 - abs(step - 1.5) * 0.12
        built += [bar("rib", (x, 0.38, 0.0), (x, 0.26, tall), 0.045, m["bone"], 5), bar("rib", (x, 0.27, tall - 0.02), (x, -0.06, tall * 0.8), 0.04, m["bone"], 5, 0.02)]
    for start, end in (((-0.7, 0.3, 0.06), (-0.1, 0.46, 0.05)), ((0.1, -0.42, 0.05), (0.62, -0.28, 0.06))):
        built += [bar("bone", start, end, 0.045, m["old_bone"], 6), rugged("knob", (0.15, 0.13, 0.13), start, m["old_bone"], seed=1, roughness=0.1), rugged("knob", (0.15, 0.13, 0.13), end, m["old_bone"], seed=2, roughness=0.1)]
    return built


def smoke_stack(m) -> list:
    """Slag chimneys grown out of one foot, crooked and uneven, their throats red hot."""
    built = [rugged("foot", (1.9, 1.6, 1.0), (0, 0, 0.0), m["basalt"], seed=20, roughness=0.12)]
    for (x, y), tall, radius, (lean_x, lean_y) in (((-0.3, 0.1), 2.3, 0.4, (0.1, 0.05)), ((0.42, 0.18), 1.6, 0.34, (0.24, 0.1)), ((0.1, -0.42), 1.05, 0.28, (-0.05, -0.18))):
        levels = [(0.0, 1.0), (0.4, 0.78), (0.75, 0.8), (1.0, 0.62)]
        spots = [(x + lean_x * share * share, y + lean_y * share * share, tall * share) for share, _ in levels]
        for start, end, (_, wide), (_, narrow) in zip(spots, spots[1:], levels, levels[1:]):
            built.append(bar("stack", start, end, radius * wide, m["basalt"], 7, radius * narrow))
        top = spots[-1]
        built += [bar("lip", (top[0], top[1], top[2] - 0.05), (top[0], top[1], top[2] + 0.06), radius * 0.74, m["basalt"], 7), bar("throat", top, (top[0], top[1], top[2] + 0.09), radius * 0.46, m["lava"], 7)]
    return built


SHAPES = {
    "basalt_columns": basalt_columns,
    "obsidian_shards": obsidian_shards,
    "lava_pool": lava_pool,
    "lava_vent": lava_vent,
    "lava_rock": lava_rock,
    "sulphur_crystals": sulphur_crystals,
    "bone_field": bone_field,
    "smoke_stack": smoke_stack,
}
