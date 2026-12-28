"""The plague town: houses nailed shut from outside, and everything the living do to keep the dead away."""
import numpy as np

import remains
from forms import ball, cut_off, limb
from graves import COFFIN
from part import Part, Prop, Stain, all_moved, along, lathe, panel, pole, turned
from roofs import roof
from sculpted import sculpted
from things import bell, scaled
from timber import band, beam, boards
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked

from infernal.bits import CLAY, arm, boulder, coal_bed, hand, put, ring, rubble, screaming
from infernal.chapel import book
from infernal.mine import shovel

HALF_LONG = 1.03


def outline_of(broad: float, half: float) -> list[tuple[float, float]]:
    """A coffin's outline from above, counter-clockwise, its foot to the front: this many times as broad as the one of the graveyard, and this long either way."""
    return [(side * wide * broad, -x * half) for side, places in ((1, reversed(COFFIN)), (-1, COFFIN)) for x, wide in places]


def box_of(at: tuple[float, float, float], seed: int, paint: str, lidded: bool = True) -> list[Part]:
    """A cheap coffin, its foot to the front and its middle here on the ground: plain boards, nails, a cross of iron on its foot."""
    outline = outline_of(0.88, HALF_LONG)
    made = []
    for index, (start, end) in enumerate(zip(outline, outline[1:] + outline[:1])):
        out = np.cross((end[0] - start[0], end[1] - start[1], 0), (0, 0, 1))
        if out @ np.array((start[0] + end[0], start[1] + end[1], 0)) < 0:
            out = -out
        made += [beam((*start, 0.11 + row * 0.20), (*end, 0.11 + row * 0.20), 0.195, 0.035, paint, seed + index * 2 + row, tuple(out), 0.004, 0.05, 0) for row in range(2)]
    made.append(panel(outline, 0.03, "black_cloth", (0, 0, 0.05), np.eye(3, dtype=np.float32), seed + 20))
    if lidded:
        made += lid_of((0, 0, 0.44), (0, 0, 0), seed + 30, paint)
    front = -HALF_LONG - 0.03
    made += [beam((0, front, 0.08), (0, front, 0.38), 0.05, 0.016, "iron", seed + 40, cuts=0), beam((-0.10, front, 0.28), (0.10, front, 0.28), 0.05, 0.018, "iron", seed + 41, cuts=0)]
    return all_moved(made, at)


def lid_of(at: tuple[float, float, float], turn: tuple[float, float, float], seed: int, paint: str) -> list[Part]:
    """A coffin's lid, a little larger than the coffin, a cross of iron along it."""
    outline = outline_of(0.95, HALF_LONG + 0.03)
    made = [panel(outline, 0.045, paint, (0, 0, 0), np.eye(3, dtype=np.float32), seed, 0.006), beam((0, -0.72, 0.030), (0, 0.66, 0.030), 0.055, 0.016, "iron", seed + 1, (0, 0, 1), 0.004, cuts=0), beam((-0.20, 0.34, 0.032), (0.20, 0.34, 0.032), 0.055, 0.016, "iron", seed + 2, (0, 0, 1), 0.004, cuts=0)]
    return all_moved(made, at, turned(turn))


def coffin_stack() -> Prop:
    """Six cheap coffins stacked for collection, the top one's lid slipped off, and its owner not as dead as they were told."""
    parts = []
    for level, count in enumerate((3, 2, 1)):
        for index in range(count):
            x, z = (index - (count - 1) / 2) * 0.83 + (0.03, -0.04, 0.02)[index] * (level + 1), level * 0.475
            turn = (3, -4, 2, -2, 3, 180)[level * 2 + index]
            parts += all_moved(box_of((0, 0, 0), 10 + 50 * (level * 3 + index), "wood" if (index + level) % 2 else "dark_wood", level < 2), (x, 0.0, z), turned((0, 0, turn)))
    parts += lid_of((0.46, -0.08, 1.46), (0, 38, 6), 330, "wood")
    parts += [*remains.shrouded((0.02, -0.52, 1.36), (0.02, 0.80, 1.28), 0.19, 340, "cloth", 320), remains.skull((0.02, -0.66, 1.50), 0.26, (-46, 0, 0), True, 280, "bone", 342), *remains.claw((-0.30, -0.42, 1.44), 0.22, (46, -30, 0), 1.2, 343)]
    parts += [arm((-0.46, -0.94, 0.46), (80, 0, 10), 0.36, 350, triangles=220, grip=1.1), remains.rope([(-1.18, -0.42, 0.10), (-1.24, -0.40, 0.46), (-0.80, -0.42, 0.56), (-0.76, -0.40, 0.94)], 0.022, 3, 351), *remains.parchment((0.42, -1.09, 0.76), FRONT, 0.18, 0.28, 353), *remains.candle((-0.92, -0.80, 0.50), 0.11, 0.034, 355), *remains.candle((-1.00, -0.70, 0.50), 0.07, 0.032, 357)]
    return Prop(parts, 1024, mud=0.35, moss=0.15, shade_reach=0.3, stains=(Stain("blood", (-0.46, -1.0, 0.35), (0.20, 0.14, 0.25)), Stain("blood", (0.0, -0.95, 1.1), (0.20, 0.15, 0.20))))


def lime_pit() -> Prop:
    """A pit of quicklime with a spade stuck in its rim, and those it hasn't finished with."""
    rng = np.random.default_rng(4)
    parts = [lathe([(1.50, 0.02), (1.40, 0.12), (0.9, 0.15), (0.0, 0.16)], "lime", 18, seed=10, rough=0.03)]
    parts[0] = parts[0].but(points=(parts[0].points * (1, 0.76, 1)).astype(np.float32))
    for index in range(15):
        a = 6.283 * index / 15 + rng.uniform(-0.08, 0.08)
        size = rng.uniform(0.26, 0.40)
        parts.append(boulder((1.50 * np.cos(a), 1.12 * np.sin(a), 0.07), (size, size * 0.8, rng.uniform(0.17, 0.30)), "mud" if index % 3 else "cave_stone", 12 + index, 60, 3))
    parts += [arm((-0.60, 0.08, 0.10), (6, -10, -12), 0.86, 30, triangles=360, grip=0.9), arm((-0.16, -0.38, 0.06), (24, 16, 10), 0.46, 31, triangles=240, grip=1.4), arm((0.52, 0.42, 0.08), (-8, 24, 40), 0.60, 32, "bone", 240, 0.6), screaming((0.12, -0.16, 0.20), 0.50, (-62, 0, 12), "dead_skin", 33, 340), remains.skull((0.66, -0.36, 0.20), 0.29, (-20, 0, 24), True, 260, seed=34), remains.skull((-0.98, -0.18, 0.19), 0.26, (-30, 12, -30), True, 220, "old_bone", 35), *remains.ribs((0.92, 0.10, 0.20), 0.48, (-66, 0, 70), 5, 36), remains.bone((-0.30, 0.52, 0.18), (0.12, 0.66, 0.26), 0.030, 38)]
    parts += [part for part in all_moved(shovel((0, 0, 0), (0, 0, -1.0), 40), (1.12, -0.62, 1.34), turned((-12, -12, 0)))] + [pole([(0.98, -0.62, 1.38), (1.26, -0.62, 1.34)], [0.024, 0.024], "wood", 6, seed=43)]
    parts += [remains.rag(((-1.30, -0.80, 0.34), (-0.90, -1.02, 0.30)), 0.34, "sacking", 44, 5, 4, 0.04, ragged=0.7)]
    return Prop(parts, 1024, mud=0.35, moss=0.05, shade_reach=0.35)


def plague_flag() -> Prop:
    """A yellow quarantine flag on a crooked pole, a skull and two bones sewn to it, bells at its ends."""
    parts = [pole([(0.0, 0.10, 0.0), (0.04, 0.10, 1.20), (0.02, 0.08, 2.40), (0.12, 0.06, 3.50)], [0.085, 0.072, 0.062, 0.040], "bark", 7, 2, 10, 0.06), pole([(-0.84, 0.0, 3.13), (0.0, -0.01, 3.20), (0.92, 0.0, 3.26)], [0.040, 0.048, 0.034], "wood", 6, 1, 11, 0.06), remains.lashing((0.10, 0.03, 3.20), (0.1, 0, 1), 0.085, 0.16, 12)]
    parts += [remains.rag(((-0.60, -0.05, 3.13), (0.72, -0.05, 3.22)), 1.72, "plague_cloth", 14, 11, 9, 0.10, ragged=0.55, fold=0.05)] + [remains.lashing((x, -0.01, 3.13 + 0.07 * (x + 0.84)), (1, 0, 0.07), 0.055, 0.06, 16 + index) for index, x in enumerate((-0.58, -0.14, 0.34, 0.70))]
    parts += [remains.skull((0.06, -0.16, 2.60), 0.44, (4, 0, 0), True, 420, seed=22), remains.bone((-0.38, -0.13, 1.90), (0.50, -0.14, 2.28), 0.040, 23), remains.bone((-0.38, -0.12, 2.28), (0.50, -0.13, 1.90), 0.040, 24), remains.lashing((0.06, -0.13, 2.09), (1, 0, 0), 0.055, 0.07, 25)]
    parts += [part for index, (x, z) in enumerate(((-0.76, 3.12), (0.86, 3.24))) for part in (*bell((x, 0, z - 0.34), 0.17, 30 + index * 10), remains.rope([(x, 0, z), (x, 0, z - 0.12)], 0.014, 3, 34 + index))]
    parts += [boulder((0.0, 0.12, 0.10), (0.40, 0.34, 0.24), "cave_stone", 50, 120, 4), *rubble([(-0.36, -0.02, 0.08, 0.17), (0.36, 0.02, 0.09, 0.18), (0.10, -0.18, 0.07, 0.13)], 51, "cave_stone"), *remains.parchment((0.03, 0.02, 1.16), FRONT, 0.20, 0.32, 55), *remains.candle((0.28, -0.16, 0.12), 0.11, 0.032, 57)]
    parts += remains.chain([(0.06, 0.02, 1.62), (-0.10, 0.0, 1.38), (0.04, 0.02, 1.32)], 0.07, 60)
    return Prop(parts, 1024, mud=0.4, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.2, -0.05, 1.75), (0.35, 0.2, 0.25)),))


def quarantine_fence() -> Prop:
    """A length of barricade: planks nailed over crossed beams, rags and bells along its rope, somebody's hands over the top."""
    parts = [beam((x + side * 0.36, -0.30, 0.0), (x - side * 0.30, 0.22, 1.66), 0.17, 0.15, "dark_wood", 10 + index * 2 + side, cuts=1, rough=0.08) for index, x in enumerate((-1.12, 1.12)) for side in (-1, 1)] + [remains.lashing((x, 0.03, 0.94), (0, 0.3, 1), 0.15, 0.14, 16 + index) for index, x in enumerate((-1.12, 1.12))]
    for index, (z, lean, wide) in enumerate(((0.36, 0.05, 0.27), (0.76, -0.06, 0.29), (1.14, 0.04, 0.26))):
        parts.append(beam((-1.64, -0.17 + z * 0.12, z - lean), (1.64, -0.17 + z * 0.12, z + lean), wide, 0.055, ("wood", "dark_wood", "wood")[index], 20 + index, cuts=3, rough=0.05))
        parts += [remains.nail((x, -0.205 + z * 0.12, z + lean * x / 1.64 + 0.05), FRONT, 0.024, 24 + index) for x in (-1.10, 1.10)]
    parts += [remains.rope([(-1.62, 0.10, 1.46), (-0.8, 0.09, 1.34), (0, 0.09, 1.30), (0.8, 0.09, 1.35), (1.62, 0.10, 1.46)], 0.022, 5, 30)]
    for index, (x, paint) in enumerate(((-1.42, "plague_cloth"), (-0.50, "cloth"), (0.52, "plague_cloth"), (1.38, "red_cloth"))):
        parts.append(remains.rag(((x - 0.12, 0.08, 1.36 + abs(x) * 0.05), (x + 0.12, 0.08, 1.36 + abs(x) * 0.05)), 0.46, paint, 32 + index, 4, 5, 0.02, ragged=0.7))
    parts += [part for index, x in enumerate((-0.86, 0.06, 0.94)) for part in bell((x, 0.09, 1.08), 0.13, 40 + index * 8)]
    # The board says it in one sign, for those who can't read.
    parts += [beam((-0.32, -0.21, 0.80), (0.52, -0.21, 0.86), 0.58, 0.035, "pale_wood", 60, cuts=1, rough=0.03), *[beam((0.10 - 0.23, -0.235, 0.83 - side * 0.19), (0.10 + 0.23, -0.235, 0.83 + side * 0.19), 0.085, 0.012, "gore", 61 + side, cuts=0) for side in (-1, 1)], remains.nail((-0.26, -0.24, 1.02), FRONT, 0.022, 64), remains.nail((0.46, -0.24, 1.06), FRONT, 0.022, 65)]
    parts += [arm((-0.60, 0.10, 0.86), (18, -8, 0), 0.44, 70, triangles=240, grip=1.6), arm((0.74, 0.12, 0.62), (62, 6, 0), 0.42, 71, triangles=240, grip=0.8), remains.skull((-1.42, -0.22, 0.86), 0.26, (0, 0, -12), True, 240, seed=72), *remains.parchment((1.40, -0.12, 1.14), FRONT, 0.17, 0.26, 73)]
    return Prop(parts, 1024, mud=0.45, moss=0.15, shade_reach=0.35, stains=(Stain("blood", (-0.60, -0.1, 1.15), (0.25, 0.14, 0.2)), Stain("blood", (0.74, -0.2, 0.62), (0.16, 0.12, 0.22))))


def rat(at: tuple[float, float, float], turn: float, seed: int, paint: str, size: float = 1.0, tilt: float = 0.0) -> list[Part]:
    """A plague rat, as long as a man's arm, its nose to the front before it is turned."""
    forms = [ball((0, 0.10, 0.02), (0.155, 0.24, 0.150), CLAY, paint), ball((0, -0.13, 0.03), (0.115, 0.17, 0.110), CLAY, paint, melt=0.08), limb([(0, -0.22, 0.05), (0, -0.33, 0.04), (0, -0.44, 0.00)], [0.090, 0.062, 0.024], CLAY, paint, melt=0.05), ball((0, -0.45, 0.005), (0.018, 0.016, 0.016), CLAY, "gore")]
    forms += [part for side in (-1, 1) for part in (ball((side * 0.072, -0.245, 0.135), (0.042, 0.016, 0.048), CLAY, "dead_skin", turned((-20, side * 20, 0)), melt=0.01), ball((side * 0.047, -0.335, 0.075), (0.016, 0.018, 0.016), CLAY, "ember"), limb([(side * 0.09, -0.16, -0.05), (side * 0.12, -0.26, -0.13)], [0.034, 0.018], CLAY, "dead_skin", melt=0.02), limb([(side * 0.13, 0.16, -0.06), (side * 0.17, 0.06, -0.14)], [0.050, 0.022], CLAY, paint, melt=0.03))]
    made = [sculpted(forms, 0.020, 230, seed=seed), pole([(0, 0.30, 0.0), (0.05, 0.46, 0.03), (-0.04, 0.62, -0.02), (0.05, 0.78, 0.02)], [0.032, 0.024, 0.016, 0.004], "dead_skin", 5, 1, seed + 1)]
    return all_moved(scaled(made, size), at, turned((tilt, 0, turn)))


def rat_heap() -> Prop:
    """The rats nobody caught, heaped over somebody who couldn't get away."""
    parts = [sculpted([ball((0, 0.08, 0.0), (0.92, 0.72, 0.52), CLAY, "plague_fur"), ball((-0.36, 0.0, 0.10), (0.42, 0.46, 0.40), CLAY, "plague_fur", melt=0.1), ball((0.30, 0.12, 0.22), (0.44, 0.40, 0.42), CLAY, "plague_fur", melt=0.1)], 0.075, 420, seed=10)]
    spots = [(-0.80, -0.44, 0.17, -24, 0), (0.02, -0.74, 0.17, 10, 0), (0.76, -0.48, 0.17, 38, 0), (-0.44, -0.30, 0.56, -36, -14), (0.42, -0.24, 0.62, 28, -12), (0.02, 0.06, 0.82, -10, -4), (-0.90, 0.26, 0.17, -96, 0), (0.92, 0.22, 0.18, 98, 0), (0.12, 0.55, 0.54, 164, -10), (-0.36, 0.42, 0.44, -150, -16), (0.36, -0.54, 0.36, -18, -20)]
    for index, (x, y, z, turn, tilt) in enumerate(spots):
        parts += rat((x, y, z), turn, 20 + index * 3, ("plague_fur", "hide", "plague_fur", "charred")[index % 4], (1.0, 1.08, 0.94)[index % 3], tilt)
    parts += [arm((-0.12, -0.46, 0.34), (54, 6, 4), 0.50, 70, triangles=240, grip=1.0), remains.skull((-0.42, -0.86, 0.14), 0.26, (-16, 0, -14), True, 240, seed=71), *remains.ribs((0.44, -0.84, 0.10), 0.40, (-74, 0, 60), 4, 72), remains.bone((-0.98, -0.74, 0.04), (-0.62, -0.90, 0.04), 0.026, 74)]
    return Prop(parts, 1024, mud=0.4, moss=0.0, shade_reach=0.25, stains=(Stain("blood", (-0.12, -0.62, 0.40), (0.28, 0.24, 0.22)), Stain("blood", (0.02, -1.15, 0.17), (0.12, 0.12, 0.10))))


def smoke_pot() -> Prop:
    """An iron pot on three clawed legs, burning herbs against the bad air, more of them waiting beside it."""
    parts = []
    for index, a in enumerate(np.radians((30, 150, 270))):
        out = np.array((np.cos(a), np.sin(a), 0.0))
        parts += [pole([tuple(out * 0.60 + (0, 0, 0.05)), tuple(out * 0.50 + (0, 0, 0.42)), tuple(out * 0.40 + (0, 0, 0.92))], [0.034, 0.030, 0.042], "iron", 6, seed=10 + index), pole([tuple(out * 0.54 + (0, 0, 0.09)), tuple(out * 0.68 + (0, 0, 0.07)), tuple(out * 0.75 + (0, 0, 0.01))], [0.034, 0.040, 0.008], "iron", 5, seed=14 + index)]
    parts += [lathe([(0.0, 0.72), (0.30, 0.76), (0.47, 0.90), (0.52, 1.06), (0.47, 1.22), (0.52, 1.28), (0.50, 1.31), (0.44, 1.24), (0.42, 1.14), (0.0, 1.12)], "black_iron", 14, seed=20, rough=0.012), band(0.525, (0, 0, 1.05), 0.07, 0.016, sides=14, seed=21)]
    parts += [screaming((0.50 * np.sin(a), -0.50 * np.cos(a), 1.02), 0.32, (-14, 0, float(np.degrees(a))), "black_iron", 22 + index, 200, 0.7) for index, a in enumerate(np.radians((0, 120, 240)))]
    parts += [ring((side * 0.56, 0, 1.12), 0.085, 0.016, (0, 0, 90), "iron", 9, 26 + side) for side in (-1, 1)] + [coal_bed((0, 0, 1.14), 0.42, 0.13, 30)]
    parts += [pole([(0.16 * np.cos(a), 0.16 * np.sin(a), 1.18), (0.28 * np.cos(a), 0.28 * np.sin(a), 1.48), (0.42 * np.cos(a), 0.42 * np.sin(a), 1.76 - 0.05 * (index % 3))], [0.018, 0.013, 0.004], "charred", 4, seed=32 + index) for index, a in enumerate((0.4, 1.4, 2.4, 3.5, 4.5, 5.5))]
    parts += [part for index, a in enumerate((0.9, 2.9, 4.9)) for part in bundle((0.20 * np.cos(a), 0.20 * np.sin(a), 1.16), (16 * np.sin(a), 16 * np.cos(a), 40 * index), 0.62, 40 + index * 4)]
    for index, (x, y, turn) in enumerate(((0.62, -0.40, 40), (0.72, 0.14, 88), (-0.52, -0.46, -40))):
        parts += bundle((x, y, 0.10), (84, 0, turn), 0.60, 60 + index * 4)
    parts += [remains.skull((-0.12, -0.62, 0.12), 0.24, (-10, 0, 8), True, 220, seed=80)]
    return Prop(parts, 1024, mud=0.35, moss=0.0, shade_reach=0.3)


def bundle(at: tuple[float, float, float], turn: tuple[float, float, float], long: float, seed: int) -> list[Part]:
    """Herbs tied in a bundle, its stalks at this place and its heads this far away."""
    stalks = [pole([(0.020 * np.cos(a), 0.020 * np.sin(a), 0.0), (0.016 * np.cos(a), 0.016 * np.sin(a), 0.34), (0.07 * np.cos(a), 0.07 * np.sin(a), 0.62)], [0.016, 0.014, 0.010], "dead_leaf", 4, seed=seed + index) for index, a in enumerate((0.0, 1.3, 2.5, 3.8, 5.1))]
    heads = [ball((0.085 * np.cos(a), 0.085 * np.sin(a), high), (0.075, 0.075, 0.17), CLAY, "weed", melt=0.03) for a, high in ((0.2, 0.66), (1.4, 0.80), (2.7, 0.68), (3.9, 0.84), (5.2, 0.72), (0.9, 0.94))]
    made = [*stalks, sculpted(heads, 0.045, 130, seed=seed + 6), remains.lashing((0, 0, 0.36), (0, 0, 1), 0.040, 0.08, seed + 7)]
    return all_moved(scaled(made, long), at, turned(turn))


def beaked_doctor() -> Prop:
    """The statue of a plague doctor: a coat to the ground, the beak, the hat, and a cane to poke the patients with."""
    parts = [lathe([(0.78, 0.0), (0.78, 0.10), (0.70, 0.14), (0.70, 0.40), (0.76, 0.46), (0.60, 0.48), (0.60, 0.60), (0.0, 0.61)], "cave_stone", 8, seed=10, rough=0.02, smooth_skin=False)]
    cloth, skin = "black_marble", "marble"
    coat = [limb([(0, 0.04, 0.60), (0, 0.05, 1.10), (0, 0.04, 1.66), (0, 0.02, 2.12)], [(0.47, 0.42), (0.38, 0.33), (0.27, 0.22), (0.36, 0.22)], CLAY, cloth), ball((0, 0.02, 2.14), (0.40, 0.23, 0.20), CLAY, cloth, melt=0.08), ball((0, -0.01, 2.44), (0.215, 0.24, 0.25), CLAY, cloth, melt=0.08)]
    coat += [limb([(np.sin(a) * 0.40, 0.04 - np.cos(a) * 0.36, 0.60), (np.sin(a) * 0.30, 0.05 - np.cos(a) * 0.27, 1.20), (np.sin(a) * 0.20, 0.04 - np.cos(a) * 0.17, 1.70)], [0.085, 0.060, 0.030], CLAY, cloth, melt=0.05) for a in np.radians((20, 65, 110, 160, 205, 250, 295, 340))]
    coat += [limb([(0, -0.18, 2.48), (0, -0.42, 2.42), (0, -0.66, 2.26), (0, -0.76, 2.12)], [0.125, 0.090, 0.048, 0.012], CLAY, skin, melt=0.03), limb([(0, -0.30, 2.44), (0, -0.74, 2.20)], [0.010, 0.008], CLAY, "hollow", cut=True, lined=True)]
    for side in (-1, 1):
        coat += [ball((side * 0.105, -0.205, 2.52), (0.075, 0.050, 0.075), CLAY, skin, melt=0.01), ball((side * 0.112, -0.240, 2.52), (0.050, 0.036, 0.050), CLAY, "soul")]
    # One sleeve to the cane, one round the book.
    coat += [limb([(0.32, 0.02, 2.16), (0.54, -0.10, 1.90), (0.62, -0.34, 1.76)], [0.14, 0.12, 0.13], CLAY, cloth, melt=0.05), limb([(-0.32, 0.02, 2.16), (-0.50, -0.08, 1.88), (-0.40, -0.34, 1.74)], [0.14, 0.12, 0.13], CLAY, cloth, melt=0.05)]
    coat += [ball((0, 0.02, 2.66), (0.50, 0.48, 0.035), CLAY, cloth, turned((4, 0, 0))), limb([(0, 0.03, 2.68), (0.01, 0.04, 3.06)], [0.235, 0.255], CLAY, cloth, melt=0.02), cut_off((0, 0.03, 3.08), (0, 0, 1), 0.6, CLAY, cloth)]
    parts += [sculpted(coat, 0.040, 1900, seed=12), band(0.252, (0.004, 0.032, 2.79), 0.10, 0.014, sides=12, seed=13).but(paint="old_bronze")]
    parts += [sculpted(put(hand(skin, 1.8), (0, 0, -0.68)), 0.022, 160, (0.66, -0.42, 1.74), turned((80, 0, 10)), 0.95, 14), pole([(0.70, -0.50, 0.60), (0.67, -0.50, 1.20), (0.68, -0.50, 1.94)], [0.024, 0.027, 0.030], "old_bronze", 7, seed=15), remains.skull((0.68, -0.50, 1.99), 0.19, (0, 0, 6), False, 160, "old_bronze", 16)]
    parts += [*book((-0.24, -0.48, 1.80), 52, 18, 1.0), sculpted(put(hand(skin, 0.8), (0, 0, -0.68)), 0.022, 150, (-0.34, -0.40, 1.66), turned((58, 0, -20)), 0.95, 20)]
    parts += [remains.skull((x, y, 0.71), 0.24, (-6, 0, turn), True, 220, paint, 24 + index) for index, (x, y, turn, paint) in enumerate(((-0.34, -0.42, -18, "bone"), (0.20, -0.50, 14, "old_bone")))] + [*remains.candle((-0.58, -0.32, 0.48), 0.13, 0.036, 30), *remains.candle((0.52, -0.42, 0.48), 0.08, 0.034, 32), *remains.parchment((0, -0.71, 0.30), FRONT, 0.24, 0.24, 34), *rat((-0.56, -0.52, 0.10), 40, 36, "plague_fur", 0.62)]
    return Prop(parts, 1024, mud=0.3, moss=0.4, shade_reach=0.4)


def plague_house() -> Prop:
    """A narrow house of two floors, its door and windows nailed shut, a red cross on the door, and somebody still inside."""
    wide, deep = 1.35, 1.10
    parts = [beam((-1.50, 0, 0.18), (1.50, 0, 0.18), 2.50, 0.36, "cob", 1, (0, 0, 1), 0, 0.03, 3)]
    for low, high, half, back, seed in ((0.36, 2.26, wide, deep, 2), (2.26, 3.72, 1.55, 1.30, 12)):
        parts += [panel([(-half, low), (half, low), (half, high), (-half, high)], 0.14, "plaster", (0, side * (back - 0.07), 0), along((-side, 0, 0), (0, side, 0)), seed + side) for side in (-1, 1)] + [panel([(-back, low), (back, low), (back, high), (-back, high)], 0.14, "plaster", (side * (half - 0.07), 0, 0), np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32), seed + 4 + side) for side in (-1, 1)]
    parts += [panel([(-1.30, 3.70), (1.30, 3.70), (0, 5.02)], 0.14, "plaster", (side * 1.48, 0, 0), np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32), 20 + side) for side in (-1, 1)]
    # Its timbers.
    for side in (-1, 1):
        parts += [beam((x, side * (deep + 0.02), 0.34), (x, side * (deep + 0.02), 2.20), 0.19, 0.16, "dark_wood", 30 + int(x * 10) + side, (0, side, 0), cuts=2) for x in (-1.30, 0.22 if side < 0 else 0.0, 1.30)]
        parts += [beam((-1.68, side * (1.30 + 0.01), z), (1.68, side * (1.30 + 0.01), z), 0.23, 0.22, "dark_wood", 44 + int(z * 10) + side, (0, side, 0), cuts=3) for z in (2.28, 3.62)] + [beam((x, side * 1.32, 2.36), (x, side * 1.32, 3.56), 0.17, 0.14, "dark_wood", 90 + int(x * 10) + side, (0, side, 0), cuts=1) for x in (-1.50, 0.0, 1.50)]
        parts += [beam((side * 1.57, -1.24, z), (side * 1.57, 1.24, z), 0.21, 0.18, "dark_wood", 120 + int(z * 10) + side, (side, 0, 0), cuts=2) for z in (2.30, 3.62)] + [beam((side * 1.57, y, 2.36), (side * 1.57, y, 3.56 if y else 4.9), 0.16, 0.14, "dark_wood", 170 + int(y * 10) + side, (side, 0, 0), cuts=1) for y in (-1.20, 0.0, 1.20)] + [beam((side * 1.57, end * 1.12, 2.42), (side * 1.57, end * 0.30, 3.50), 0.13, 0.12, "dark_wood", 200 + side + 3 * end, (side, 0, 0), cuts=1) for end in (-1, 1)]
        parts += [beam((x, -1.12, 1.92), (x, -1.38, 2.20), 0.15, 0.14, "dark_wood", 210 + side, (side, 0, 0), cuts=0) for x in (side * 1.30,)]
    parts += roof(1.78, 1.50, 3.62, 5.04, 6, "slate", 220, holes=((2, 3), (2, 4), (3, 3)), columns=10)
    # The chimney, cold.
    parts += [beam((0.92 + (0.02, -0.02, 0.01, 0.0)[index % 4], 0.50, 4.30 + 0.21 * index), (0.92, 0.50, 4.51 + 0.21 * index), 0.50, 0.50, "dis_brick", 240 + index, cuts=0) for index in range(4)] + [beam((0.92, 0.50, 5.12), (0.92, 0.50, 5.24), 0.60, 0.60, "dis_brick", 246, cuts=0)]
    # The door under its cross, nailed over.
    parts += boards((-0.93, -1.17, 0.40), (0.96, 0, 0), (0, 0, 1.56), 5, 0.05, "wood", 250, 0.015, 0.04) + [beam((side, -1.19, 0.38), (side, -1.19, 2.04), 0.15, 0.15, "dark_wood", 258 + index, cuts=1) for index, side in enumerate((-1.02, 0.12))] + [beam((-1.12, -1.20, 2.06), (0.22, -1.20, 2.06), 0.17, 0.17, "dark_wood", 260, cuts=1), beam((-0.45, -1.215, 0.72), (-0.45, -1.215, 1.80), 0.17, 0.016, "gore", 261, cuts=0), beam((-0.80, -1.217, 1.42), (-0.10, -1.217, 1.42), 0.17, 0.016, "gore", 262, cuts=0)]
    parts += [beam((-1.14, -1.26, 0.66), (0.24, -1.26, 0.86), 0.18, 0.045, "pale_wood", 264, cuts=1, ends=("broken", "sawn")), beam((-1.12, -1.28, 1.14), (0.22, -1.28, 0.98), 0.17, 0.045, "pale_wood", 265, cuts=1)]
    parts += barred_window(0.76, -1.13, 1.45, 0.52, 0.60, FRONT, 270, 2) + barred_window(-0.75, -1.34, 2.98, 0.56, 0.62, FRONT, 300, 2) + barred_window(0.75, -1.34, 2.98, 0.56, 0.62, FRONT, 330, 2) + barred_window(1.60, 0.55, 2.98, 0.50, 0.56, RIGHT, 360, 1) + barred_window(-1.60, 0.55, 2.98, 0.50, 0.56, LEFT, 390, 1) + barred_window(0.0, 1.13, 1.40, 0.60, 0.60, BACK, 420, 2)
    parts += [arm((0.82, -1.18, 2.72), (58, 0, 10), 0.44, 450, triangles=240, grip=0.5), *remains.shrouded((0.62, -1.44, 0.14), (1.42, -1.28, 0.12), 0.15, 452, "cloth", 300), *remains.candle((-0.86, -1.34, 0.36), 0.12, 0.036, 456), *rat((0.42, -1.50, 0.09), -60, 460, "plague_fur", 0.6), *remains.beast_skull((0.0, -1.52, 3.74), 0.56, (-10, 0, 0), 420, 464)]
    stains = (Stain("blood", (0.80, -1.3, 2.55), (0.18, 0.2, 0.45)), Stain("soot", (-0.75, -1.3, 3.40), (0.35, 0.2, 0.3)), Stain("blood", (-0.45, -1.2, 0.70), (0.25, 0.1, 0.35)))
    return Prop(parts, 2048, crooked((0.022, -0.010), 0.16, (2.6, 5.0), 1.9, 0.05, 3), mud=0.45, moss=0.3, shade_reach=0.6, stains=stains)


SHAPES = {
    "grim_beaked_doctor": beaked_doctor,
    "grim_coffin_stack": coffin_stack,
    "grim_lime_pit": lime_pit,
    "grim_plague_flag": plague_flag,
    "grim_plague_house": plague_house,
    "grim_quarantine_fence": quarantine_fence,
    "grim_rat_heap": rat_heap,
    "grim_smoke_pot": smoke_pot,
}
