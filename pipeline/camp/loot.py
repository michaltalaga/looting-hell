"""What was carried out of Hell and out of everybody's kitchen: the fence's stall, and the heap the mob sleeps beside."""
import numpy as np

import remains
from forms import ball, slab
from goods import chest
from part import Part, Prop, lathe, panel, pole, turned
from roofs import ridge_spikes, roof
from sculpted import sculpted
from tents import cloth_between
from things import CLAY, blade, cauldron, hung, keg, lantern, skulls
from timber import beam, boards, wheel
from treasure import candlestick, coins, goblet
from walls import BACK, FRONT, LEFT, RIGHT, crooked, facing, planked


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
