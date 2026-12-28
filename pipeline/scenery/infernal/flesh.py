"""The flesh pits, where the ground itself is alive and hungry."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, lathe, pole, turned
from sculpted import sculpted
from woods import face_of

from infernal.bits import CLAY, arm, bones, put, rubble


def eye(at: tuple[float, float, float], size: float, looks: tuple[float, float, float], seed: int, iris: str = "sulphur") -> list[Part]:
    """An eyeball, its slit pupil the way it looks (turned from the front)."""
    round_part = lathe([(0.0, -1.0), (0.62, -0.78), (0.96, -0.28), (0.96, 0.28), (0.62, 0.78), (0.0, 1.0)], "wax", 9, at, turned(looks) @ turned((90, 0, 0)), seed)
    made = [round_part.but(points=((round_part.points - at) * size + at).astype(np.float32))]
    for index, (paint, wide, tall, high) in enumerate(((iris, 0.60, 0.60, 0.74), ("hollow", 0.16, 0.50, 0.84))):
        disc = lathe([(1.0, 0.0), (0.72, 0.12), (0.0, 0.16)], paint, 8, seed=seed + 1 + index)
        points = disc.points @ np.array(((wide, 0, 0), (0, 0, tall), (0, -1, 0)), np.float32)
        made.append(disc.but(points=(((points + (0, -high, 0)) * size) @ turned(looks).T + at).astype(np.float32)))
    return made


def veins(lines: list[list[tuple[float, float, float]]], thick: float, seed: int, paint: str = "meat") -> list[Part]:
    return [pole(line, [thick * share for share in np.linspace(1.0, 0.30, len(line))], paint, 5, 1, seed + index, 0.16) for index, line in enumerate(lines)]


def teeth_row() -> Prop:
    """A gum with a row of teeth taller than a man's waist, what it last closed on still between them."""
    rng = np.random.default_rng(2)
    forms = [ball((x, 0, 0.02), (0.60, 0.44, 0.34), CLAY, "flesh", melt=0.12) for x in (-1.38, -0.46, 0.46, 1.38)]
    places = [-1.60 + step * 0.457 for step in range(8)]
    forms += [ball((x, 0, 0.24), (0.26, 0.27, 0.16), CLAY, "flesh", melt=0.08) for x in places]
    parts = [sculpted(forms, 0.065, 760, seed=10)]
    for step, x in enumerate(places):
        tall = 1.0 + 0.3 * np.sin(step * 1.7) + rng.uniform(-0.05, 0.1)
        lean, aside = rng.uniform(-0.10, 0.10), rng.uniform(-0.12, 0.12)
        broken = step in (2, 6)
        if broken:
            parts.append(pole([(x, 0.0, 0.16), (x, 0.0, 0.42), (x + aside * 0.4, lean * 0.4, 0.62)], [0.19, 0.18, 0.13], "goat_horn", 7, 1, 20 + step, 0.16))
            continue
        parts.append(pole([(x, 0.0, 0.14), (x, 0.0, 0.42), (x + aside * 0.5, lean * 0.5 - 0.03, 0.14 + tall * 0.62), (x + aside * 1.3, lean + 0.02, 0.10 + tall)], [0.165, 0.185, 0.125, 0.012], "goat_horn", 7, 2, 20 + step, 0.08))
    parts += [remains.skull((-0.46, -0.10, 0.62), 0.28, (-6, 0, 18), True, 280, seed=40), *remains.ribs((0.72, -0.18, 0.62), 0.50, (-14, 20, 20), 5, 41), *remains.claw((1.62, -0.30, 0.40), 0.24, (30, 0, 0), 0.9, 43), arm((-1.14, -0.16, 0.36), (46, 14, 16), 0.52, 44, triangles=240, grip=1.2), *bones([((0.10, -0.40, 0.14), (0.44, -0.46, 0.10)), ((-0.92, -0.38, 0.22), (-0.70, -0.46, 0.12))], 0.026, 45), remains.rag(((0.92, -0.20, 0.86), (1.24, -0.18, 0.84)), 0.55, "sacking", 47, 5, 5, 0.03, ragged=0.7)]
    parts += veins([[(x - 0.2, -0.36, 0.26), (x, -0.42, 0.16), (x + 0.24, -0.45, 0.06)] for x in (-1.5, -0.2, 0.9)], 0.030, 50)
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.35, stains=tuple(Stain("blood", (x, -0.05, 0.62), (0.18, 0.2, 0.24)) for x in (-0.60, 0.70, 1.55, -1.15)))


def polyps() -> Prop:
    """A clump of swollen polyps, every one of them an eye, one burst."""
    forms = [ball((0, 0, 0.0), (0.74, 0.64, 0.30), CLAY, "flesh")]
    clump = ((-0.35, 0.10, 0.48, 0.31), (0.32, 0.20, 0.55, 0.36), (0.05, -0.30, 0.34, 0.24), (0.55, -0.22, 0.28, 0.18), (-0.58, -0.22, 0.24, 0.17), (-0.18, 0.42, 0.24, 0.18))
    looks = ((4, 0, -16), (-14, 0, 10), (6, 0, 6), (0, 0, 30), (4, 0, -34), (0, 0, 180))
    for (x, y, z, size), turn in zip(clump, looks):
        out = turned(turn) @ np.array((0, -1.0, 0.30))
        forms += [ball((x, y, z), (size, size, size * 1.08), CLAY, "dead_skin", melt=0.05), limb([(x, y, z), (x * 0.86, y * 0.86, 0.05)], [size * 0.55, size * 0.72], CLAY, "flesh", melt=0.08)]
        forms += [ball(tuple(np.array((x, y, z)) + out * size * 0.93), (size * 0.56, size * 0.56, size * 0.42), CLAY, "gore", turned(turn), cut=True, lined=True)]
    parts = [sculpted(forms, 0.036, 1500, seed=10)]
    for index, ((x, y, z, size), turn) in enumerate(zip(clump[:5], looks)):
        if index == 2:
            continue
        at = np.array((x, y, z)) + turned(turn) @ np.array((0, -1.0, 0.30)) * size * 0.66
        parts += eye(tuple(at), size * 0.44, (turn[0] - 14, 0, turn[2]), 20 + index * 4, "sulphur" if index % 2 else "gore")
    # The one that burst had somebody in it.
    parts += [remains.skull((0.05, -0.47, 0.40), 0.20, (-10, 0, 4), True, 200, seed=50), pole([(0.03, -0.55, 0.28), (0.02, -0.60, 0.14), (0.05, -0.58, 0.03)], [0.045, 0.030, 0.040], "gore", 6, seed=51, rough=0.2)]
    parts += veins([[(x + 0.02, y - size * 0.7, z - size * 0.6), (x + aside, y - size * 0.9, z - size * 0.05), (x + aside * 1.6, y - size * 0.55, z + size * 0.72)] for (x, y, z, size), aside in ((clump[0], -0.16), (clump[1], 0.22), (clump[1], -0.20))], 0.018, 54) + [arm((0.58, 0.16, 0.18), (-6, 40, 0), 0.40, 60, triangles=200, grip=1.0)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.05, -0.5, 0.2), (0.24, 0.24, 0.22)),))


def tentacles() -> Prop:
    """Three tentacles up out of a mouth in the ground, one with somebody's leg."""
    lip = [(0.44 * np.cos(a), 0.40 * np.sin(a), 0.10) for a in np.linspace(0, 6.283, 13)]
    forms = [ball((0, 0, -0.02), (0.60, 0.55, 0.20), CLAY, "flesh"), limb(lip, [0.10] * 13, CLAY, "flesh", melt=0.05), ball((0, 0, 0.24), (0.33, 0.29, 0.26), CLAY, "gore", cut=True, lined=True)]
    parts = [sculpted(forms, 0.050, 460, seed=10)]
    parts += [pole([(0.40 * np.cos(a), 0.36 * np.sin(a), 0.12), (0.27 * np.cos(a), 0.24 * np.sin(a), 0.24)], [0.040, 0.004], "old_bone", 5, seed=12 + index) for index, a in enumerate(np.arange(11) * 0.571)]
    for arm_of, (turn, tall, curl) in enumerate(((-95, 2.05, 0.72), (35, 1.66, 0.68), (150, 1.32, 0.64))):
        a = np.radians(turn)
        out = np.array((np.cos(a), np.sin(a), 0.0))
        line = []
        for share in np.linspace(0, 1, 11):
            bend = 0.10 + curl * np.sin(share * np.pi * 0.95) + (0.20 * (share - 0.8) if share > 0.8 else 0) - (0.10 if share < 0.05 else 0)
            line.append(np.array((bend * out[0] * 0.92, bend * out[1] * 0.92, tall * np.sin(share * np.pi * 0.62))))
        # Its end curls in on itself.
        way = (line[-1] - line[-2]) / np.linalg.norm(line[-1] - line[-2])
        for step in range(4):
            angle = np.radians(48 * (step + 1))
            up = np.cross(np.cross(way, out), way)
            line.append(line[-1] + (way * np.cos(angle) + up * np.sin(angle) * 0.8) * (0.105 - 0.017 * step))
        thick = np.interp(np.linspace(0, 1, len(line)), (0, 0.25, 0.7, 1), (0.19, 0.145, 0.082, 0.022))
        parts.append(sculpted([limb([tuple(point) for point in line], list(thick), CLAY, "flesh")], 0.034, 620, seed=30 + arm_of))
        for step in range(1, len(line) - 3):
            ahead = line[step + 1] - line[step - 1]
            ahead /= np.linalg.norm(ahead)
            inner = -(out - ahead * (out @ ahead))
            inner /= np.linalg.norm(inner)
            side = np.cross(ahead, inner)
            for way_of in (-1, 1):
                foot = line[step] + (inner * 0.86 + side * way_of * 0.42) * thick[step]
                face = inner * 0.86 + side * way_of * 0.42
                parts.append(pole([tuple(foot - face * 0.01), tuple(foot + face * 0.030)], [thick[step] * 0.24, thick[step] * 0.33], "dead_skin", 7, seed=40 + arm_of * 30 + step * 2 + way_of))
    parts += [remains.skull((0.46, -0.52, 0.12), 0.25, (-16, 0, 20), True, 220, seed=150), *bones([((-0.62, -0.44, 0.03), (-0.34, -0.62, 0.03)), ((0.50, 0.32, 0.05), (0.66, 0.10, 0.04))], 0.024, 151), *remains.claw((0.10, -0.62, 0.05), 0.20, (-82, 0, 10), 0.7, 153)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0, -0.1, 0.12), (0.5, 0.45, 0.12)),))


def vein_mound() -> Prop:
    """A swelling in the ground, veins over it, half of somebody grown into it."""
    forms = [ball((0, 0.06, 0.0), (0.84, 0.70, 0.60), CLAY, "flesh"), ball((-0.40, 0.14, 0.30), (0.34, 0.34, 0.30), CLAY, "flesh", melt=0.10), ball((0.30, 0.24, 0.42), (0.36, 0.32, 0.26), CLAY, "flesh", melt=0.10)]
    forms += [*put(face_of("dead_skin"), (0.02, -0.44, 0.52), 0.46, (-26, 0, 4)), ball((0.02, -0.26, 0.42), (0.20, 0.18, 0.24), CLAY, "dead_skin", melt=0.05), limb([(-0.30, -0.40, 0.30), (0.02, -0.40, 0.26), (0.34, -0.36, 0.32)], [0.10, 0.12, 0.10], CLAY, "dead_skin", melt=0.08), limb([(0.34, -0.36, 0.32), (0.58, -0.52, 0.44), (0.66, -0.66, 0.66)], [0.075, 0.058, 0.044], CLAY, "dead_skin", melt=0.05)]
    parts = [sculpted(forms, 0.040, 1300, seed=10), *remains.claw((0.665, -0.68, 0.66), 0.21, (16, -6, 0), 0.6, 12, "dead_skin", 1.0)]
    lines = []
    for turn in range(0, 360, 45):
        a = np.radians(turn + 12)
        if 235 < turn + 12 < 300:
            continue
        lines.append([(r * np.cos(a + wind) * 0.86, 0.06 + r * np.sin(a + wind) * 0.72, high) for r, high, wind in ((0.10, 0.63, 0.0), (0.45, 0.60, 0.10), (0.74, 0.44, 0.02), (0.93, 0.24, 0.12), (1.02, 0.02, 0.04))])
        lines.append([(r * np.cos(a + wind) * 0.86, 0.06 + r * np.sin(a + wind) * 0.72, high) for r, high, wind in ((0.74, 0.44, 0.02), (0.92, 0.27, 0.26), (1.02, 0.02, 0.34))])
    parts += veins(lines, 0.042, 20)
    parts += [lathe([(0.10, 0.0), (0.085, 0.05), (0.04, 0.085), (0.0, 0.09)], "gore", 8, (x, y, z), turned((lean, tilt, 0)), 40 + index) for index, (x, y, z, lean, tilt) in enumerate(((-0.46, 0.02, 0.58, 12, -14), (0.34, 0.12, 0.66, 8, 10), (-0.70, 0.20, 0.34, -6, -50)))]
    parts += [arm((-0.56, -0.32, 0.26), (44, -24, -20), 0.42, 50, triangles=220, grip=1.2), remains.skull((-0.42, -0.72, 0.13), 0.25, (-18, 0, -20), True, 220, "old_bone", 52), *rubble([(0.30, -0.80, 0.03, 0.08)], 53, "meat", 24)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0.02, -0.48, 0.40), (0.20, 0.16, 0.14)),))


SHAPES = {
    "grim_polyps": polyps,
    "grim_teeth_row": teeth_row,
    "grim_tentacles": tentacles,
    "grim_vein_mound": vein_mound,
}
