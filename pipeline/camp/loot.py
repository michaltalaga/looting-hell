"""What was carried out of Hell and out of everybody's kitchen: the fence's stall, the reliquary, and the heap the mob sleeps beside."""
import numpy as np

import remains
from forms import ball, slab
from goods import chest
from part import Part, Prop, Stain, lathe, panel, pole, turned
from roofs import ridge_spikes, roof
from sculpted import sculpted
from tents import cloth_between
from things import CLAY, blade, candles, cauldron, hung, keg, lantern, skulls
from timber import beam, boards, shingled, wheel
from walls import BACK, FRONT, LEFT, RIGHT, crooked, facing, gothic, lancet, planked


def candlestick(at: tuple[float, float, float], size: float, seed: int, paint: str = "gilt") -> list[Part]:
    x, y, z = at
    profile = [(0.11, 0.0), (0.10, 0.03), (0.03, 0.07), (0.045, 0.14), (0.025, 0.20), (0.035, 0.34), (0.022, 0.40), (0.07, 0.46), (0.0, 0.47)]
    return [lathe([(r * size, up * size) for r, up in profile], paint, 8, at, seed=seed), *remains.candle((x, y, z + 0.46 * size), 0.14 * size, 0.026 * size, seed + 1)]


def goblet(at: tuple[float, float, float], seed: int, paint: str = "silver", turn: np.ndarray | None = None) -> Part:
    return lathe([(0.055, 0.0), (0.045, 0.02), (0.014, 0.05), (0.014, 0.10), (0.05, 0.13), (0.065, 0.22), (0.055, 0.22), (0.0, 0.15)], paint, 8, at, turn, seed)


def coins(at: tuple[float, float, float], wide: float, high: float, seed: int) -> Part:
    """A drift of gold."""
    rng = np.random.default_rng(seed)
    lumps = [ball((0, 0, 0), (wide, wide * 0.8, high), CLAY, "gilt")] + [ball((rng.uniform(-0.8, 0.8) * wide, rng.uniform(-0.65, 0.65) * wide, 0), (wide * 0.4, wide * 0.4, high * rng.uniform(0.5, 0.9)), CLAY, "gilt", melt=0.05) for _ in range(5)]
    return sculpted(lumps, max(0.035, wide * 0.09), 240, at, seed=seed)


def saint(at: tuple[float, float, float], tall: float, turn: np.ndarray, seed: int) -> list[Part]:
    """An altar panel prised off some church's wall, in its gilt frame."""
    wide = tall * 0.62
    outline = [(-wide / 2, 0), (wide / 2, 0), (wide / 2, tall * 0.8), (0, tall), (-wide / 2, tall * 0.8)]
    face = turn @ facing(FRONT)
    ring = [np.array(at) + face @ (x, y, 0.03) for x, y in (*outline, outline[0], outline[1])]
    return [panel(outline, 0.05, "painted_saint", at, face, seed), pole(ring, [0.035] * len(ring), "gilt", 4, seed=seed + 1)]


def counter(x: float, y: float, long: float, seed: int) -> list[Part]:
    made = boards((x - long / 2, y - 0.34, 0.90), (0, 0.68, 0), (long, 0, 0), 3, 0.06, "wood", seed, 0.02, 0.05)
    made += boards((x - long / 2 + 0.04, y - 0.28, 0.03), (long - 0.08, 0, 0), (0, 0, 0.85), int(long / 0.2), 0.035, "dark_wood", seed + 5, 0.04, 0.08)
    return made + [beam((x + end * (long / 2 - 0.05), y + 0.25, 0), (x + end * (long / 2 - 0.05), y + 0.25, 0.9), 0.10, 0.10, "dark_wood", seed + 40 + end, cuts=0) for end in (-1, 1)]


def fence_1() -> Prop:
    """A handcart with a cover over it, everything on it somebody else's. One comes in behind the counter from its left."""
    parts = counter(0.0, -0.35, 2.3, 10)
    parts += [beam((x, y, 0), (x + 0.02, y, high), 0.10, 0.10, "dark_wood", 60 + index, cuts=1, bend=0.015, ends=("sawn", "sharp")) for index, (x, y, high) in enumerate(((-1.3, -0.75, 2.25), (1.3, -0.75, 2.2), (-1.3, 1.30, 2.75), (1.3, 1.30, 2.7)))]
    parts += [cloth_between([(x, 1.40, 2.68) for x in np.linspace(-1.55, 1.55, 9)], [(x, -1.10, 2.10) for x in np.linspace(-1.6, 1.6, 9)], "gold_stripes", 66, 4, 0.05, 0.10)]
    parts += boards((-1.3, 1.27, 0.1), (2.6, 0, 0), (0, 0, 2.3), 12, 0.04, "dark_wood", 70, 0.10, 0.10, (4,), (8,))
    parts += [part for index, (x, size) in enumerate(((-0.95, 1.0), (-0.70, 0.8), (0.95, 1.1))) for part in candlestick((x, -0.42, 0.94), size, 90 + 5 * index)]
    parts += [goblet((x, -0.52, 0.94), 110 + index, "silver" if index % 2 else "gilt") for index, x in enumerate((-0.40, -0.22, 0.02))] + [coins((0.42, -0.40, 0.92), 0.20, 0.09, 116)]
    parts += saint((1.75, -0.55, 0.02), 1.25, turned((14, 0, -18)), 118) + chest((-1.75, -0.75, 0), 14, 122, 0.8, True) + chest((0.75, 0.85, 0), 0, 140, 0.9)
    parts += hung((-1.28, -0.95, 2.2), lantern((0, 0, 0), 150), 0.12, 158) + skulls([(1.35, -1.05, 0.12)], 160)
    parts += [remains.rag(((-0.95, -0.72, 0.92), (0.15, -0.72, 0.92)), 0.62, "red_cloth", 164, 6, 4, 0.03, ragged=0.3)]
    parts += [part for index, x in enumerate((-0.6, 0.0, 0.6)) for part in blade((x, 1.21, 1.95), (0.1, 0, -1), 170 + index)]
    return Prop(parts, 1024, crooked((0.02, -0.01), 0.0, (0, 1), 1.6, 0.05, 71), mud=0.45, moss=0.1, shade_reach=0.5)


def fence_2() -> Prop:
    """A lock-up built of doors, nothing in it asked about, and a gibbet to say what happens to thieves. One comes in between the counter and the wall on its right."""
    wide, deep = 2.35, 1.35
    parts = planked((0, 0.55 + deep, 0), BACK, 2 * wide, 0.0, 2.7, 2.7, 12, 10, "dark_wood")
    for index, side in enumerate((LEFT, RIGHT)):
        parts += planked((side[0] * wide, 0.55, 0), side, 2 * deep, 0.0, 2.7, 4.0, 7, 30 + index * 10, "dark_wood")
    parts += [beam((x * wide, 0.55 + y * deep, 0), (x * wide, 0.55 + y * deep, 2.75), 0.20, 0.20, "dark_wood", 60 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)] + [beam((-wide - 0.1, 0.55 - deep, 2.65), (wide + 0.1, 0.55 - deep, 2.62), 0.22, 0.20, "dark_wood", 66, cuts=2)]
    parts += roof(wide + 0.35, deep + 0.4, 2.55, 4.15, 6, "shingle", 70, ((2, 3), (3, 3)), 9, 0.55) + ridge_spikes((-wide - 0.3, 0.55, 4.2), (wide + 0.3, 0.55, 4.2), 11, 0.3, 90)
    parts += counter(-0.5, -0.75, 3.2, 100) + [cloth_between([(x, -0.75, 2.62) for x in np.linspace(-2.4, 2.4, 13)], [(x, -1.95, 2.10) for x in np.linspace(-2.45, 2.45, 13)], "gold_stripes", 150, 3, 0.05, 0.12)]
    parts += [beam((x, -1.85, 0), (x, -1.85, 2.18), 0.09, 0.09, "dark_wood", 152 + index, cuts=1) for index, x in enumerate((-2.35, 2.35))]
    # Shelves lit from below, crammed.
    parts += [beam((-2.1, 1.55, high), (2.1, 1.55, high), 0.42, 0.05, "wood", 156 + index, (0, 0, 1), cuts=1) for index, high in enumerate((0.75, 1.35, 1.95))]
    rng = np.random.default_rng(3)
    for index, x in enumerate(np.linspace(-1.8, 1.8, 8)):
        for level, high in enumerate((0.78, 1.38, 1.98)):
            pick, seed = rng.integers(0, 4), 200 + index * 10 + level * 3
            if pick == 0:
                parts += candlestick((x, 1.5, high), 0.8, seed)
            elif pick == 1:
                parts.append(goblet((x, 1.48, high), seed, "gilt"))
            elif pick == 2:
                parts.append(lathe([(0.10, 0.0), (0.15, 0.12), (0.10, 0.26), (0.06, 0.30), (0.08, 0.34), (0.0, 0.34)], "silver" if level else "bronze", 8, (x, 1.5, high), seed=seed))
    parts += [part for index, (x, size) in enumerate(((-1.8, 1.2), (-1.5, 0.9), (0.8, 1.2))) for part in candlestick((x, -0.80, 0.94), size, 300 + 5 * index)]
    parts += [goblet((x, -0.95, 0.94), 320 + index, "silver" if index % 2 else "gilt") for index, x in enumerate((-1.15, -0.95, -0.7, 0.4))] + [coins((-0.2, -0.80, 0.92), 0.30, 0.13, 326)]
    parts += saint((3.0, -1.0, 0.02), 1.6, turned((12, 0, -14)), 330) + saint((0.45, -1.28, 0.02), 0.85, turned((10, 0, 6)), 334) + chest((-2.55, -1.35, 0), 18, 340, 1.0, True) + chest((-2.95, -0.55, 0), 40, 352, 0.75) + chest((-2.6, -0.5, 0.0), -10, 360, 0.7)
    parts += hung((0.0, -0.75, 2.6), lantern((0, 0, 0), 370, 1.2), 0.15, 378) + hung((-2.1, -1.85, 2.15), lantern((0, 0, 0), 380), 0.10, 388)
    parts += [beam((3.0, 0.4, 0), (3.02, 0.4, 3.9), 0.18, 0.18, "dark_wood", 390, cuts=2), beam((2.9, 0.45, 3.75), (3.05, -0.85, 3.85), 0.15, 0.15, "dark_wood", 391, (0, 0, 1), cuts=0)] + remains.cage((3.04, -0.75, 3.7), 1.5, 0.62, 392)
    parts += skulls([(-0.25, -1.35, 0.13), (-1.95, -1.6, 0.12)], 400) + [remains.rag(((-1.9, -1.12, 0.92), (-0.5, -1.12, 0.92)), 0.65, "red_cloth", 404, 7, 4, 0.03, ragged=0.3)]
    return Prop(parts, 1024, crooked((-0.015, 0.0), 0.16, (2.6, 4.2), 2.5, 0.06, 73), mud=0.45, moss=0.25, shade_reach=0.6)


def relic(at: tuple[float, float, float], size: float, seed: int) -> list[Part]:
    """A gilt house for a saint's bones, its windows burning, a hand standing on it."""
    x, y, z = at
    wide, deep, high = 0.62 * size, 0.34 * size, 0.40 * size
    made = [beam((x - wide / 2 - 0.05, y, z + 0.04), (x + wide / 2 + 0.05, y, z + 0.04), 0.08, deep + 0.12, "gilt", seed, cuts=0), beam((x - wide / 2, y, z + 0.08 + high / 2), (x + wide / 2, y, z + 0.08 + high / 2), high, deep, "gilt", seed + 1, cuts=0, bend=0, rough=0.02)]
    gable = [(-deep * 0.62, 0), (deep * 0.62, 0), (0, deep * 0.9)]
    made.append(panel(gable, wide + 0.08, "gilt", (x, y, z + 0.08 + high), np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], -1).astype(np.float32), seed + 2))
    made += [panel(gothic(0.15 * size, 0, 0.17 * size, 0.29 * size), 0.02, "ember", (x + dx * wide, y - deep / 2 - 0.01, z + 0.13), facing(FRONT), seed + 3 + index) for index, dx in enumerate((-0.31, 0.0, 0.31))]
    made += [lathe([(0.03 * size, 0.0), (0.05 * size, 0.05 * size), (0.0, 0.18 * size)], "gilt", 6, (x + dx * (wide / 2 + 0.02), y, z + 0.08 + high + deep * 0.86), seed=seed + 8) for dx in (-1, 1)]
    return made + remains.claw((x, y, z + 0.06 + high + deep * 0.75), 0.17 * size, (0, 0, 10), 1.3, seed + 10)


def reliquary_1() -> Prop:
    """A stolen altar under a roof on four posts, drowned in wax."""
    parts = [beam((-1.55 + 0.25 * step, 0.15 + 0.12 * step, 0.12 + 0.24 * step), (1.55 - 0.25 * step, 0.15 + 0.12 * step, 0.12 + 0.24 * step), 0.26, 2.7 - 0.5 * step, "rock", 10 + step, cuts=1, rough=0.03, fineness=0.6) for step in range(3)]
    parts += [beam((-0.62, 0.45, 1.15), (0.62, 0.45, 1.15), 0.88, 0.62, "masonry", 14, cuts=1, bend=0), beam((-0.78, 0.45, 1.64), (0.78, 0.45, 1.64), 0.12, 0.80, "rock", 15, cuts=1)] + relic((0, 0.45, 1.70), 1.45, 20)
    parts += [beam((x * 1.05, 0.40 + y * 0.85, 0.7), (x * 1.0, 0.40 + y * 0.80, 3.4), 0.17, 0.17, "dark_wood", 40 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    parts += roof(1.55, 1.35, 3.2, 4.7, 5, "shingle", 50, ((2, 5),), 7, 0.40) + ridge_spikes((-1.55, 0.4, 4.75), (1.55, 0.4, 4.75), 8, 0.36, 70)
    parts += [remains.rag(((-0.70, 0.02, 1.62), (0.70, 0.02, 1.62)), 0.85, "red_cloth", 80, 7, 4, 0.02, ragged=0.25)]
    rng = np.random.default_rng(5)
    parts += candles([(x, rng.uniform(-0.78, -0.5), 0.50) for x in np.linspace(-0.95, 0.95, 6)] + [(x, rng.uniform(-1.05, -0.95), 0.25) for x in np.linspace(-1.25, 1.25, 6)], 84) + candles([(-0.62, 0.2, 1.7), (0.62, 0.2, 1.7), (0.5, 0.6, 1.7)], 100)
    parts += skulls([(-1.2, -0.85, 0.36), (1.15, -0.60, 0.62), (0.9, -0.95, 0.36), (-1.0, -0.45, 0.85)], 104) + hung((0.0, -0.4, 3.35), lantern((0, 0, 0), 110, 1.1), 0.35, 118)
    parts += saint((-1.35, 0.55, 0.45), 1.5, turned((4, 0, 24)), 120) + saint((1.35, 0.55, 0.45), 1.5, turned((4, 0, -24)), 124)
    stains = (Stain("soot", (0, 0.4, 3.2), (1.1, 1.0, 0.5)), Stain("blood", (0, -0.7, 0.5), (0.7, 0.4, 0.3)))
    return Prop(parts, 1024, crooked((0.0, -0.01), 0.12, (3.2, 4.8), 1.7, 0.04, 75), mud=0.3, moss=0.3, shade_reach=0.5, stains=stains)


def reliquary_2() -> Prop:
    """A chapel, or its better half: pointed windows full of fire, a spire of iron, the relic in its open door."""
    wide, deep, eave, top = 1.95, 2.0, 3.6, 6.3
    parts = [beam((-wide - 0.35, 0.6, 0.15), (wide + 0.35, 0.6, 0.15), 0.34, 2 * deep + 0.9, "rock", 10, cuts=1, rough=0.02, fineness=0.6), beam((-1.15, -1.95, 0.08), (1.15, -1.95, 0.08), 0.20, 0.8, "rock", 11, cuts=1)]
    turn90 = np.stack([(0, 1, 0), (0, 0, 1), (1, 0, 0)], -1).astype(np.float32)
    parts += [panel([(-deep, 0.3), (deep, 0.3), (deep, eave), (-deep, eave)], 0.34, "masonry", (side * wide, 0.6, 0), turn90, 14 + side) for side in (-1, 1)]
    parts.append(panel([(-wide, 0.3), (wide, 0.3), (wide, eave), (0, top + 0.35), (-wide, eave)], 0.34, "masonry", (0, 0.6 + deep, 0), facing(BACK), 18))
    # The front: a gable with a pointed door cut through it.
    door = [(-0.78, 0.3), (-0.78, 1.9), (-0.45, 2.55), (0, 3.0)]
    left = [(-wide, 0.3), *door, (0, top + 0.35), (-wide, eave)]
    parts += [panel(left, 0.34, "masonry", (0, 0.6 - deep, 0), facing(FRONT), 20), panel([(-x, y) for x, y in left[::-1]], 0.34, "masonry", (0, 0.6 - deep, 0), facing(FRONT), 21)]
    front = 0.6 - deep - 0.2
    arch = [(-0.86, front, 0.3), (-0.86, front, 1.95), (-0.50, front, 2.65), (0, front, 3.12), (0.50, front, 2.65), (0.86, front, 1.95), (0.86, front, 0.3)]
    parts.append(pole(arch, [0.13] * 7, "rock", 6, seed=24, rough=0.06))
    for side in (-1, 1):
        ends = (0.6 - deep - 0.25, 0.6 + deep + 0.25) if side > 0 else (0.6 + deep + 0.25, 0.6 - deep - 0.25)
        parts += shingled(tuple((side * 0.02, y, top + 0.45) for y in ends), tuple((side * (wide + 0.38), y, eave - 0.2) for y in ends), 7, "slate", 30 + side, 0.06, 9, ((3, 6),) if side > 0 else ())
    parts += ridge_spikes((0, 0.6 - deep - 0.3, top + 0.5), (0, 0.6 + deep + 0.3, top + 0.5), 11, 0.42, 60)
    parts += [beam((side * (wide + 0.35), y, 0.2), (side * (wide + 0.12), y, eave - 0.5), 0.62, 0.42, "masonry_up", 70 + index * 3 + side, (side, 0, 0), cuts=1, rough=0.03, narrow=0.55) for side in (-1, 1) for index, y in enumerate((-1.2, 0.6, 2.4))]
    parts += [part for side, seed in ((LEFT, 90), (RIGHT, 110)) for index, y in enumerate((-0.3, 1.5)) for part in lancet((side[0] * (wide + 0.18), y, 2.15), side, 0.62, 1.75, seed + index * 5, "blood_glass")]
    parts += lancet((0, front + 0.01, 4.35), FRONT, 0.70, 1.25, 130, "blood_glass") + relic((0, 0.05, 1.42), 1.7, 140) + [beam((-0.72, 0.05, 0.85), (0.72, 0.05, 0.85), 1.08, 0.7, "masonry", 160, cuts=1, bend=0), beam((-1.6, 1.4, 1.8), (1.6, 1.4, 1.8), 2.6, 0.05, "ember", 161, cuts=0, bend=0, rough=0)]
    parts += [part for side in (-1, 1) for part in saint((side * 1.42, front - 0.10, 0.75), 1.65, turned((3, 0, 0)), 165 + side * 3)]
    rng = np.random.default_rng(6)
    parts += candles([(x, rng.uniform(-2.2, -1.75), 0.18) for x in (-1.0, -0.82, -0.6, 0.55, 0.78, 1.02)] + [(x, rng.uniform(-1.42, -1.35), 0.32) for x in (-1.75, -1.5, 1.4, 1.7)], 180) + skulls([(-1.35, -1.85, 0.14), (1.4, -1.8, 0.14), (1.6, -1.55, 0.13), (-1.15, -2.25, 0.13), (0.95, -2.3, 0.13)], 210, 0.27)
    parts += [pole([(0, 0.6 - deep - 0.2, top + 0.4), (0, 0.6 - deep - 0.2, top + 2.0)], [0.07, 0.02], "gilt", 6, seed=220), beam((-0.36, 0.6 - deep - 0.2, top + 1.4), (0.36, 0.6 - deep - 0.2, top + 1.4), 0.09, 0.07, "gilt", 221, cuts=0)]
    stains = (Stain("soot", (0, front, 3.2), (0.8, 0.4, 0.7)), Stain("blood", (0, -1.8, 0.25), (0.6, 0.5, 0.25)), Stain("soot", (0, front, 5.0), (0.6, 0.4, 0.5)))
    return Prop(parts, 1024, mud=0.45, moss=0.5, shade_reach=0.7, stains=stains)


def plunder() -> Prop:
    """The mob's takings, tipped out in the street: chests, church gold, somebody's bed, a barrel of helmets."""
    parts = [coins((0, -0.1, 0), 1.0, 0.34, 10), coins((0.75, -0.55, 0), 0.42, 0.15, 11)]
    parts += chest((-0.85, 0.15, 0.05), 28, 20, 1.05, True) + chest((0.65, 0.55, 0.0), -16, 40, 0.95) + chest((0.62, 0.58, 0.50), -30, 60, 0.70, True) + chest((-0.25, 0.75, 0.0), 8, 80, 1.1)
    parts += saint((-0.15, 0.42, 0.45), 1.45, turned((14, 0, 6)), 100) + saint((1.35, 0.35, 0.0), 1.1, turned((18, 0, -28)), 104)
    parts += candlestick((-0.32, -0.42, 0.22), 1.3, 110) + candlestick((0.28, -0.15, 0.30), 1.0, 114) + candlestick((-1.35, -0.45, 0.0), 1.5, 118, "silver")
    parts += [goblet((0.05, -0.62, 0.20), 122, "silver", turned((78, 0, 30))), goblet((0.52, -0.72, 0.12), 123, "gilt", turned((84, 0, -50))), goblet((-0.62, -0.62, 0.10), 124, "gilt")]
    parts += [part for part in keg((1.35, -0.35, 0), 130, True, -24)] + skulls([(0.98, -0.80, 0.12), (-0.98, -0.78, 0.12)], 140) + cauldron((-1.55, 0.55, 0), 0.36, 146, "gilt")
    parts += wheel((-0.55, 1.15, 0.55), 0.56, (0.1, -1, 0.35), 8, 0.08, 150, (2,)) + [remains.rag(((0.45, 0.32, 0.92), (1.05, 0.15, 0.90)), 0.6, "red_cloth", 160, 5, 4, 0.04, (0, -0.25, 0))]
    parts += [sculpted([slab((0, 0, 0), (0.5, 0.32, 0.10), CLAY, "sacking", rounding=0.09), ball((0.12, 0, 0.10), (0.3, 0.24, 0.10), CLAY, "sacking", melt=0.08)], 0.05, 140, (-1.35, -0.05, 0.12), turned((0, 8, 40)), seed=164)]
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.45)
