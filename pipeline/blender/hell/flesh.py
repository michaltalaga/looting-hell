"""The flesh pits, where the ground itself is alive and hungry."""
import math
import random

from solids import bar, lathe, placed, rugged, skull


def teeth_row(m) -> list:
    """A gum with a row of teeth taller than a man's knee: a wall that would like to close."""
    rng = random.Random(2)
    built = [rugged("gum", (1.15, 0.95, 0.62), (x, 0, 0.0), m["flesh"], seed=70 + index, roughness=0.07) for index, x in enumerate((-1.35, -0.45, 0.45, 1.35))]
    for step in range(8):
        x = -1.55 + step * 0.443
        tall = 1.0 + 0.3 * math.sin(step * 1.7) + rng.uniform(-0.05, 0.1)
        built.append(placed(lathe("tooth", [(0.0, 0.0), (0.2, 0.0), (0.19, tall * 0.5), (0.0, tall)], m["bone"], 6), (x, 0.0, 0.12), (rng.uniform(-10, 10), rng.uniform(-8, 8), 30), (1, 0.8, 1)))
    return built


def polyps(m) -> list:
    """A clump of swollen polyps, one burst."""
    built = [rugged("mound", (1.5, 1.3, 0.55), (0, 0, 0.0), m["flesh"], seed=80, roughness=0.1)]
    for index, (x, y, z, size) in enumerate(((-0.35, 0.1, 0.48, 0.62), (0.32, 0.22, 0.55, 0.72), (0.05, -0.35, 0.34, 0.48), (0.55, -0.25, 0.28, 0.36), (-0.6, -0.25, 0.24, 0.34))):
        built += [rugged("polyp", (size, size, size * 1.1), (x, y, z), m["pale_flesh"], seed=81 + index, roughness=0.05), rugged("eye", (size * 0.36, size * 0.36, size * 0.36), (x, y - size * 0.3, z + size * 0.36), m["blood" if index % 2 else "sulphur"], seed=90, roughness=0.03)]
    return built


def tentacles(m) -> list:
    """Three tentacles up out of the ground, curling at the tips, pale suckers inside."""
    built = [rugged("mound", (1.1, 1.0, 0.4), (0, 0, 0.0), m["blood"], seed=110, roughness=0.1)]
    for turn, tall, curl in ((-95, 2.1, 0.75), (35, 1.7, 0.7), (150, 1.35, 0.65)):
        a = math.radians(turn)
        points = []
        for step in range(8):
            share = step / 7
            bend = 0.2 + curl * math.sin(share * math.pi * 0.95) + (0.18 if share > 0.85 else 0)
            points.append((bend * math.cos(a) * 0.9, bend * math.sin(a) * 0.9, tall * math.sin(share * math.pi * 0.62)))
        for step, (start, end) in enumerate(zip(points, points[1:])):
            thick = 0.19 * (1 - step / 7.5)
            built += [bar("arm", start, end, thick, m["flesh"], 7, thick * 0.86), rugged("sucker", (thick * 1.0, thick * 1.0, thick * 1.0), (end[0] - thick * 0.75 * math.cos(a), end[1] - thick * 0.75 * math.sin(a), end[2] - thick * 0.25), m["pale_flesh"], seed=3, roughness=0.03)]
    return built


def vein_mound(m) -> list:
    """A swelling in the ground with veins over it, half a skeleton grown into it."""
    built = [rugged("mound", (1.7, 1.4, 1.1), (0, 0, 0.0), m["flesh"], seed=120, roughness=0.08)]
    for turn in range(0, 360, 60):
        a = math.radians(turn + 12)
        points = [(0.1, 0.56), (0.45, 0.45), (0.68, 0.24), (0.88, 0.0)]
        built += [bar("vein", (r0 * math.cos(a) * 1.02, r0 * math.sin(a) * 0.86, z0), (r1 * math.cos(a + 0.12), r1 * math.sin(a + 0.12) * 0.84, z1), 0.055, m["blood"], 5) for (r0, z0), (r1, z1) in zip(points, points[1:])]
    return built + skull((0.05, -0.42, 0.34), 0.42, m, lean=-24) + [bar("arm", (0.45, -0.42, 0.3), (0.72, -0.66, 0.62), 0.045, m["bone"]), bar("arm", (0.72, -0.66, 0.62), (0.6, -0.86, 0.95), 0.04, m["bone"])]


SHAPES = {
    "teeth_row": teeth_row,
    "polyps": polyps,
    "tentacles": tentacles,
    "vein_mound": vein_mound,
}
