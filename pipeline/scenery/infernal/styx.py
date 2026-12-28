"""The marsh of Styx, where the angry fight in the mud and the sullen lie under it."""
import numpy as np

import remains
from forms import ball, limb, slab
from graves import winged_skull
from part import Part, Prop, Stain, all_moved, larger, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import beam
from treasure import coins
from woods import face_of, grown, noose, roots

from infernal.bits import CLAY, arm, bones, drift, hand, noble_face, put, rubble, shore


def reeds(places: list[tuple[float, float]], tall: float, seed: int) -> list[Part]:
    """A few dead stalks at each place."""
    rng = np.random.default_rng(seed)
    made = []
    for index, (x, y) in enumerate(places):
        for stalk in range(3):
            lean, high = rng.uniform(-0.12, 0.12, 2), tall * rng.uniform(0.6, 1.0)
            foot = np.array((x, y, -0.02)) + (*rng.uniform(-0.05, 0.05, 2), 0)
            made.append(pole([foot, foot + (lean[0] * 0.4, lean[1] * 0.4, high * 0.6), foot + (lean[0], lean[1], high)], [0.014, 0.012, 0.004], "thatch", 4, seed=seed + index * 3 + stalk))
    return made


def pad(at: tuple[float, float, float], size: float, turn: float, seed: int) -> Part:
    """A rotten leaf afloat, torn in at one side."""
    rng = np.random.default_rng(seed)
    turns = np.linspace(0.30, 2 * np.pi - 0.30, 9)
    return panel([(0.0, 0.0), *[(size * rng.uniform(0.82, 1.05) * np.cos(each), size * rng.uniform(0.82, 1.05) * np.sin(each)) for each in turns]], 0.012, "weed", at, turned((rng.uniform(-4, 4), rng.uniform(-4, 4), turn)), seed)


def drowned(at: tuple[float, float, float], turn: float, seed: int, screams: bool = False) -> list[Part]:
    """Somebody lying on their back just under the water, their face out of it, their hair afloat."""
    face = face_of("dead_skin") if screams else noble_face("dead_skin")
    forms = [*face, *[limb([(0.24 * np.cos(each), 0.16, 0.42 * np.sin(each) + 0.05), (0.52 * np.cos(each), 0.26, 0.62 * np.sin(each) + 0.10), (0.86 * np.cos(each + 0.2), 0.27, 0.98 * np.sin(each + 0.2) + 0.12)], [(0.10, 0.05), (0.09, 0.03), (0.03, 0.02)], CLAY, "weed", melt=0.04) for each in (0.15, 0.75, 1.35, 1.95, 2.6, 3.0)]]
    return [sculpted(forms, 0.045, 420, at, turned((0, 0, turn)) @ turned((-84, 0, 0)), 0.42, seed)]


def bog_pool() -> Prop:
    """Black water and rotten leaves; the sullen lie in it on their backs and look up."""
    parts = shore(1.42, 0.26, 70, "cave_stone") + [pad(at, size, turn, 40 + index) for index, (at, size, turn) in enumerate((((-0.65, 0.42, 0.045), 0.25, 30), ((0.30, 0.78, 0.045), 0.21, 200), ((0.76, -0.55, 0.045), 0.28, 110), ((-0.95, -0.35, 0.045), 0.18, 280), ((0.95, 0.30, 0.045), 0.19, 330)))]
    parts += drowned((-0.35, -0.38, 0.03), 14, 50) + drowned((0.36, 0.08, 0.02), -28, 52, True)
    parts += remains.claw((-0.02, -0.72, 0.08), 0.20, (-30, 14, 30), 0.6, 54, "dead_skin", 1.3) + reeds([(-1.36, 0.45), (-1.10, 0.92), (1.30, 0.62), (1.48, -0.22), (-0.62, 1.38)], 0.44, 56)
    parts += [remains.skull((1.02, -1.12, 0.14), 0.24, (-18, 8, 20), True, 200, "old_bone", 72)]
    return Prop(parts, 1024, mud=0.45, moss=0.15, shade_reach=0.3)


def drowning_man() -> Prop:
    """The angry, still fighting: he shouts, and hands from below have hold of him."""
    skin = "dead_skin"
    forms = [ball((0, 0.10, 0.22), (0.34, 0.24, 0.30), CLAY, skin), limb([(-0.30, 0.08, 0.38), (0, 0.06, 0.44), (0.30, 0.08, 0.38)], [0.10, 0.11, 0.10], CLAY, skin, melt=0.06), limb([(0, 0.04, 0.44), (0, -0.02, 0.60)], [0.085, 0.080], CLAY, skin, melt=0.05)]
    forms += put(face_of(skin), (0, -0.06, 0.74), 0.38, (-16, 0, 8)) + [ball((0.01, 0.03, 0.83), (0.145, 0.135, 0.125), CLAY, "hollow", melt=0.02), *[limb([(side * 0.12, 0.0, 0.84), (side * 0.15, 0.04, 0.68), (side * 0.13, 0.08, 0.54)], [0.045, 0.040, 0.012], CLAY, "hollow", melt=0.02) for side in (-1, 1)]]
    forms += [limb([(-0.32, 0.08, 0.38), (-0.62, -0.02, 0.72), (-0.51, -0.11, 1.14)], [0.090, 0.068, 0.046], CLAY, skin, melt=0.05), *put(hand(skin, 2.2), (-0.60, -0.02, 0.61), 0.78, (12, 10, 0))]
    forms += [limb([(0.32, 0.08, 0.38), (0.64, -0.10, 0.58), (0.80, -0.28, 0.94)], [0.090, 0.068, 0.046], CLAY, skin, melt=0.05), *put(hand(skin, 0.3), (0.58, -0.05, 0.42), 0.80, (22, 20, 0))]
    parts = [drift([(0, 0, 0.80, 0.80, 0.16), (-0.35, -0.20, 0.55, 0.55, 0.12), (0.40, 0.25, 0.55, 0.55, 0.12)], "mud", 10, 200, 0.10), sculpted(forms, 0.028, 1300, seed=12)]
    # Those under him pull.
    parts += [arm((0.30, -0.38, 0.02), (8, 16, 24), 0.42, 20, grip=1.5), arm((-0.42, -0.28, 0.0), (14, -26, -30), 0.46, 21, grip=1.6), arm((-0.62, 0.42, 0.02), (-20, 34, 160), 0.44, 22), arm((0.62, 0.52, 0.02), (-16, -30, 200), 0.40, 23)]
    parts += remains.shackle((-0.52, -0.105, 1.08), 0.062, 0.016, (6, 12, 0), 26) + remains.chain([(-0.45, -0.11, 1.05), (-0.36, -0.20, 0.80), (-0.42, -0.42, 0.40), (-0.50, -0.60, 0.10)], 0.080, 28)
    parts += reeds([(0.62, -0.60), (-0.70, -0.10), (0.10, 0.72)], 0.42, 32) + rubble([(0.80, 0.10, 0.03, 0.11), (-0.30, -0.80, 0.03, 0.10)], 36, "cave_stone") + [remains.skull((0.52, -0.62, 0.12), 0.20, (-24, 20, 30), False, 170, "old_bone", 38)]
    return Prop(parts, 1024, mud=0.5, moss=0.25, shade_reach=0.4)


def root_arch() -> Prop:
    """The roots of a tree long gone, tall enough to walk under; what fed it still screams in the crown."""
    parts = []
    legs = (((-1.5, 0.2, -0.05), (-1.22, 0.05, 0.95), (-0.92, 0.0, 1.75), (-0.25, 0.0, 2.38), 0.21), ((1.45, -0.2, -0.05), (1.28, -0.05, 0.95), (0.98, 0.03, 1.72), (0.25, 0.0, 2.38), 0.23), ((0.35, 1.2, -0.05), (0.40, 1.02, 0.80), (0.30, 0.66, 1.65), (0.05, 0.12, 2.30), 0.17), ((-0.55, -1.0, -0.05), (-0.60, -0.86, 0.75), (-0.42, -0.58, 1.58), (-0.10, -0.10, 2.28), 0.15))
    for index, (foot, knee, bend, end, thick) in enumerate(legs):
        parts.append(pole([foot, knee, bend, end], [thick * 1.15, thick * 0.82, thick * 0.95, thick * 0.85], "bark", 8, 3, 10 + index, 0.16))
        # Smaller ones wind round each and claw at the ground beside it.
        path = np.array((foot, knee, bend, end))
        wound = [path[0] + (0.24, -0.16, 0.0), path[1] + (-thick, -thick * 0.6, -0.2), path[1] * 0.4 + path[2] * 0.6 + (thick * 0.9, -thick * 0.7, 0), path[2] * 0.4 + path[3] * 0.6 + (0, -thick * 0.8, 0.05)]
        parts.append(pole(wound, [thick * 0.42, thick * 0.34, thick * 0.32, thick * 0.20], "bark", 5, 3, 20 + index, 0.14))
        rng = np.random.default_rng(30 + index)
        parts += [moved(root, (foot[0], foot[1], 0)) for root in roots(rng, 3, thick * 0.8, 0.26 if index < 2 else 0.20, 34 + index * 4, "bark", 0.22)]
    crown = [ball((0, 0, 2.42), (0.40, 0.34, 0.32), CLAY, "bark"), limb([(-0.38, 0.0, 2.26), (0, -0.06, 2.62), (0.38, 0.0, 2.26)], [0.15, 0.18, 0.15], CLAY, "bark", melt=0.08), *put(face_of("bark"), (0, -0.24, 2.34), 0.66, (8, 0, 0))]
    parts.append(sculpted(crown, 0.045, 620, seed=50))
    rng = np.random.default_rng(52)
    parts += grown(np.array((0.12, 0, 2.62)), np.array((0.55, -0.1, 0.75)), 0.36, 0.095, rng, 2, 60, "bark") + grown(np.array((-0.12, 0.02, 2.62)), np.array((-0.6, 0.15, 0.75)), 0.32, 0.085, rng, 2, 80, "bark")
    parts += [remains.rag(((x - 0.09, y, top), (x + 0.09, y, top + 0.02)), drop, "weed", 100 + index, 4, 5, 0.02, ragged=0.7) for index, (x, y, top, drop) in enumerate(((-0.80, -0.12, 1.90, 0.62), (-0.48, -0.10, 2.16, 0.40), (0.46, -0.10, 2.14, 0.72), (0.86, -0.12, 1.82, 0.52), (1.12, -0.16, 1.40, 0.45)))]
    parts += noose((0.62, -0.02, 2.02), 0.34, 110) + [remains.skull((-0.98, -0.06, 0.16), 0.25, (-18, 10, 24), True, 240, "old_bone", 116), remains.skull((1.02, -0.46, 0.12), 0.23, (-16, 0, -18), False, 200, "old_bone", 117), *bones([((-0.72, -0.40, 0.04), (-0.36, -0.52, 0.04))], 0.022, 118)]
    return Prop(parts, 1024, mud=0.5, moss=0.7, shade_reach=0.5)


def sunken_idol() -> Prop:
    """A god of the marsh sunk to its lip, its eyes still lit."""
    at, lean = (0.05, 0.05, 0.92), (-6, 7, 0)
    stone = "cave_stone"
    around = [(0.335 * np.cos(turn), 0.05 + 0.375 * np.sin(turn)) for turn in np.radians(np.arange(-90, 271, 30))]
    head = noble_face(stone, "soul") + [limb([(x, y, 0.29) for x, y in around], [(0.045, 0.075)] * 13, CLAY, stone, melt=0.015)]
    head += [limb([(x, y, 0.32), (x * 1.12, 0.05 + (y - 0.05) * 1.12, 0.44 if index in (4, 9) else 0.60)], [0.075, 0.050 if index in (4, 9) else 0.022], CLAY, stone, melt=0.02) for index, (x, y) in enumerate(around[:12]) if index % 3 != 2 or index == 11]
    head += [limb([(side * 0.40, 0.0, 0.10), (side * 0.43, -0.02, -0.16), (side * 0.41, -0.04, -0.34)], [0.055, 0.070, 0.055], CLAY, stone, melt=0.03) for side in (-1, 1)]
    # A crack runs down from its crown.
    head += [limb([(0.18, -0.30, 0.44), (0.24, -0.36, 0.22), (0.20, -0.40, 0.02), (0.27, -0.34, -0.14)], [0.020, 0.014, 0.012, 0.006], CLAY, "hollow", cut=True)]
    parts = [sculpted(put(head, at, 1.95, lean), 0.072, 1500, seed=10), drift([(0, 0, 1.76, 1.76, 0.20), (-0.80, -0.70, 0.70, 0.70, 0.20), (0.85, -0.45, 0.70, 0.70, 0.16)], "mud", 12, 260, 0.14)]
    parts += [remains.rag(((x - wide, y, z), (x + wide, y, z + 0.02)), drop, "weed", 20 + index, 5, 5, 0.03, ragged=0.7) for index, (x, y, z, wide, drop) in enumerate(((-0.58, -0.66, 1.72, 0.12, 0.72), (0.78, -0.55, 1.58, 0.11, 0.62), (0.98, -0.36, 1.22, 0.08, 0.50)))]
    parts += reeds([(-1.30, -0.35), (1.32, 0.42), (-0.95, 0.95), (1.10, -0.95)], 0.75, 30) + [part for index, (x, y) in enumerate(((-0.62, -1.18), (-0.40, -1.30), (0.42, -1.26), (0.62, -1.12))) for part in remains.candle((x, y, 0.14), 0.12 + 0.04 * (index % 2), 0.036, 44 + index)]
    parts += [remains.skull((0.02, -1.24, 0.24), 0.26, (-12, 0, 6), True, 260, seed=50), coins((0.02, -1.42, 0.10), 0.20, 0.07, 52, "hoard"), *bones([((-0.95, -1.05, 0.16), (-0.62, -0.92, 0.17))], 0.022, 53), *rubble([(1.42, -0.42, 0.06, 0.20), (-1.40, 0.42, 0.06, 0.18), (0.30, 1.42, 0.06, 0.20)], 54, stone)]
    return Prop(parts, 1024, mud=0.55, moss=0.75, shade_reach=0.6)


def fungus_shelf(at: tuple[float, float, float], turn: float, size: float, seed: int) -> list[Part]:
    """A shelf of fungus on a trunk, growing out to the front before it is turned, its gills alight."""
    forms = [ball((0, -0.34, 0.02), (0.52, 0.46, 0.15), CLAY, "fungus"), ball((0.20, -0.52, 0.0), (0.32, 0.28, 0.10), CLAY, "fungus", melt=0.08), ball((-0.24, -0.46, 0.03), (0.30, 0.28, 0.10), CLAY, "fungus", melt=0.08), limb([(0, 0.10, -0.12), (0, -0.20, -0.02)], [0.16, 0.12], CLAY, "fungus", melt=0.08), ball((0, -0.36, -0.10), (0.44, 0.40, 0.075), CLAY, "soul", cut=True, lined=True)]
    # Light seeps out along the rim from the gills.
    rim = pole([(0.46 * np.sin(each), -0.34 - 0.44 * np.cos(each), -0.052) for each in np.linspace(-1.75, 1.75, 9)], [0.020, *[0.034] * 7, 0.020], "soul", 4, 1, seed + 1, 0.2)
    return [sculpted(forms, 0.05, 190, at, turned((8, 0, turn)), size, seed), moved(larger(rim, size), at, turned((8, 0, turn)))]


def bog_fungus() -> Prop:
    """A rotten trunk with somebody grown into it, pale shelves of fungus on both, lit from below."""
    trunk = [limb([(0, 0, 0.30), (0.02, 0, 0.48), (-0.02, 0.02, 1.05), (0.03, 0, 1.62)], [0.44, 0.35, 0.32, 0.27], CLAY, "bark"), *[limb([(0.22 * np.cos(turn), 0.22 * np.sin(turn), 0.42), (0.46 * np.cos(turn), 0.46 * np.sin(turn), 0.12), (0.70 * np.cos(turn + 0.3), 0.70 * np.sin(turn + 0.3), -0.03)], [0.14, 0.12, 0.05], CLAY, "bark", melt=0.08) for turn in (0.3, 1.5, 2.7, 3.9, 5.0)]]
    trunk += put(face_of("bark"), (-0.02, -0.25, 1.18), 0.56, (4, 0, 6)) + [ball((0.03, 0, 1.72), (0.19, 0.19, 0.24), CLAY, "hollow", melt=0.03, cut=True)]
    parts = [sculpted(trunk, 0.052, 760, seed=10)] + spikes_of_wood(12)
    for index, (turn, z, size) in enumerate(((10, 0.52, 0.72), (-56, 0.80, 0.62), (62, 1.00, 0.62), (-74, 1.50, 0.44), (112, 0.70, 0.58), (-118, 1.10, 0.56), (176, 0.85, 0.54))):
        out = 0.26
        parts += fungus_shelf((out * np.sin(np.radians(turn)), -out * np.cos(np.radians(turn)), z), turn, size, 20 + index)
    parts += [drift([(0, 0, 0.80, 0.80, 0.11), (0.35, -0.25, 0.50, 0.50, 0.09)], "mud", 40, 130, 0.12)]
    parts += [part for index, (x, y, tall) in enumerate(((0.62, -0.42, 0.24), (0.52, -0.58, 0.16), (-0.60, -0.46, 0.20), (-0.50, 0.52, 0.22))) for part in toadstool((x, y, 0.05), tall, 44 + index * 2)] + [arm((-0.36, -0.44, 0.10), (12, -24, -14), 0.44, 60, "bark", 180)]
    return Prop(parts, 1024, mud=0.45, moss=0.7, shade_reach=0.4)


def spikes_of_wood(seed: int) -> list[Part]:
    """Where a trunk broke off."""
    rng = np.random.default_rng(seed)
    return [pole([(0.03 + 0.21 * np.cos(turn), 0.21 * np.sin(turn), 1.48), (0.03 + 0.21 * np.cos(turn), 0.21 * np.sin(turn), 1.62 + tall)], [0.055, 0.006], "bark", 4, seed=seed + index) for index, (turn, tall) in enumerate(zip(np.arange(7) * 0.9, rng.uniform(0.02, 0.26, 7)))]


def toadstool(at: tuple[float, float, float], tall: float, seed: int) -> list[Part]:
    return [pole([at, (at[0] + 0.02, at[1], at[2] + tall)], [0.028, 0.020], "fungus", 6, 1, seed), lathe([(0.0, -0.02), (0.075, -0.015), (0.080, 0.005), (0.045, 0.060), (0.0, 0.075)], "fungus", 8, (at[0] + 0.02, at[1], at[2] + tall), seed=seed + 1, rough=0.08)]


def stone_toad() -> Prop:
    """A toad as big as an ox cut from one stone, what people brought it on its tongue."""
    stone = "cave_stone"
    forms = [ball((0, 0.34, 0.72), (0.96, 0.92, 0.72), CLAY, stone), ball((0, -0.50, 0.86), (0.78, 0.52, 0.42), CLAY, stone, melt=0.16), ball((0, -0.42, 0.42), (0.76, 0.56, 0.24), CLAY, stone, melt=0.10)]
    forms += [slab((0, -0.86, 0.66), (0.66, 0.42, 0.105), CLAY, "hollow", turned((-4, 0, 0)), 0.09, melt=0.04, cut=True), ball((0, -0.62, 0.575), (0.42, 0.46, 0.055), CLAY, "gore", melt=0.02)]
    forms += [ball((side * 0.50, -0.42, 1.28), (0.235, 0.235, 0.215), CLAY, stone, melt=0.07) for side in (-1, 1)] + [ball((side * 0.55, -0.62, 1.32), (0.155, 0.08, 0.052), CLAY, "hollow", turned((0, side * 6, side * 14)), melt=0.01, cut=True) for side in (-1, 1)]
    forms += [ball((side * 0.98, 0.60, 0.50), (0.30, 0.56, 0.46), CLAY, stone, turned((0, side * -8, side * 12)), melt=0.08) for side in (-1, 1)] + [limb([(side * 0.72, -0.30, 0.62), (side * 0.98, -0.52, 0.42), (side * 0.90, -0.72, 0.12)], [0.20, 0.17, 0.15], CLAY, stone, melt=0.10) for side in (-1, 1)]
    forms += [limb([(side * 0.90, -0.70, 0.10), (side * (0.90 + away), -1.10, 0.06)], [0.095, 0.062], CLAY, stone, melt=0.05) for side in (-1, 1) for away in (-0.22, 0.0, 0.22)] + [limb([(side * 1.02, 0.30, 0.08), (side * (1.08 + away * 0.6), -0.16 - abs(away), 0.05)], [0.10, 0.06], CLAY, stone, melt=0.05) for side in (-1, 1) for away in (0.0, 0.20)]
    rng = np.random.default_rng(13)
    warts = [(float(0.90 * np.cos(turn) * np.sin(up)), float(0.34 + 0.88 * np.sin(turn) * np.sin(up)), float(0.72 + 0.71 * np.cos(up))) for turn, up in zip(rng.uniform(-0.2, 3.4, 13), rng.uniform(0.15, 1.15, 13))]
    forms += [ball(at, (0.085, 0.085, 0.070), CLAY, stone, melt=0.03) for at in warts]
    parts = [sculpted(forms, 0.068, 1900, seed=10)]
    parts += [remains.skull((-0.26, -0.78, 0.70), 0.21, (-10, 0, 10), False, 200, seed=20), coins((0.14, -0.82, 0.60), 0.24, 0.08, 21, "hoard"), *remains.candle((0.40, -0.88, 0.60), 0.08, 0.030, 22), *remains.candle((-0.02, -0.98, 0.585), 0.06, 0.028, 23), *remains.claw((0.30, -0.98, 0.63), 0.17, (-78, 0, 30), 0.7, 24)]
    parts += [part for index, (x, y) in enumerate(((-0.58, -1.05), (-0.42, -1.14), (0.50, -1.08))) for part in remains.candle((x, y, 0.0), 0.13 + 0.05 * (index % 2), 0.040, 30 + index)] + [remains.skull((0.24, -1.10, 0.11), 0.21, (-14, 0, -12), True, 200, "old_bone", 36), *remains.chain([(-0.86, -0.30, 1.08), (-0.40, -0.90, 0.40), (0.40, -0.92, 0.36), (0.88, -0.30, 1.04)], 0.14, 40)]
    return Prop(parts, 1024, mud=0.4, moss=0.85, shade_reach=0.5, stains=(Stain("blood", (0, -1.0, 0.45), (0.40, 0.25, 0.30)),))


def boardwalk() -> Prop:
    """Four metres of planks over the mud, to lay end to end; something holds on to it from below."""
    rng = np.random.default_rng(5)
    parts = [beam((-2.0, side * 0.55, 0.31), (2.0, side * 0.55, 0.31), 0.13, 0.14, "marsh_wood", 1 + side, cuts=3, rough=0.10) for side in (-1, 1)] + [pole([(x, side * 0.62, -0.10), (x + 0.02, side * 0.63, tall)], [0.095, 0.080], "marsh_wood", 7, 1, 4 + index, 0.12) for index, (x, side, tall) in enumerate(((-1.7, -1, 0.62), (-1.7, 1, 0.55), (0.1, -1, 0.56), (0.1, 1, 0.64), (1.6, -1, 0.60), (1.6, 1, 0.66)))]
    for index in range(10):
        if index not in (3, 7):
            x, half, aside, tilt = -1.8 + index * 0.4, rng.uniform(0.64, 0.74), rng.uniform(-0.03, 0.03), rng.uniform(-0.07, 0.07)
            parts.append(beam((x - tilt, aside - half, 0.42 + rng.uniform(-0.01, 0.02)), (x + tilt, aside + half, 0.42 + rng.uniform(-0.01, 0.02)), 0.33, 0.065, "marsh_wood" if index % 3 else "wood", 12 + index, (0, 0, 1), cuts=1, rough=0.09, ends=("sawn", "broken") if index in (4, 8) else ("sawn", "sawn")))
    parts += [remains.nail((-1.8 + index * 0.4, side * 0.55, 0.462), (0, 0, 1), 0.020, 30 + index) for index in (0, 2, 5, 9) for side in (-1, 1)]
    parts += remains.claw((-0.60, -0.42, 0.44), 0.24, (-46, 0, 170), 1.2, 40, "dead_skin", 1.4) + remains.claw((1.02, 0.36, 0.42), 0.22, (40, 0, 150), 1.1, 41, "dead_skin", 1.4)
    parts += [remains.rag(((x - 0.12, side * 0.70, 0.40), (x + 0.12, side * 0.70, 0.42)), 0.34, "weed", 50 + index, 4, 4, 0.02, ragged=0.7, out=(0, side, 0)) for index, (x, side) in enumerate(((-1.40, -1), (0.62, -1), (-0.55, 1), (1.28, 1)))]
    parts += [remains.lashing((0.1, -0.62, 0.48), (0, 0, 1), 0.10, 0.10, 56), remains.skull((-1.05, 0.34, 0.565), 0.22, (-10, 0, 30), False, 190, "old_bone", 57)]
    return Prop(parts, 1024, mud=0.55, moss=0.7, shade_reach=0.3)


def marsh_tomb() -> Prop:
    """A lamp tower for the ferryman, leaning in the mud, the last keeper bricked into it."""
    lean = turned((0, 6, 0))
    tower = [beam((0, 0, -0.10), (0, 0, 2.22), 1.12, 1.12, "round_masonry", 10, bend=0, rough=0.04, cuts=3, narrow=0.74), beam((0, 0, 2.18), (0, 0, 2.34), 1.04, 1.04, "cave_stone", 11, bend=0, rough=0.05, cuts=0), beam((0, 0, -0.10), (0, 0, 0.26), 1.32, 1.32, "cave_stone", 12, bend=0, rough=0.06, cuts=0)]
    tower += [beam((0, 0, 2.36), (0, 0, 2.76), 0.40, 0.40, "ember", 13, bend=0, rough=0, cuts=0)] + [beam((x, y, 2.32), (x, y, 2.86), 0.12, 0.12, "cave_stone", 14 + index, bend=0, cuts=1) for index, (x, y) in enumerate((x, y) for x in (-0.33, 0.33) for y in (-0.33, 0.33))]
    tower += [pole([(x, y, 2.33), (x, y, 2.86)], [0.014, 0.014], "iron", 4, seed=20 + index) for index, (x, y) in enumerate(((-0.11, -0.33), (0.11, -0.33), (-0.11, 0.33), (0.11, 0.33), (-0.33, -0.11), (-0.33, 0.11), (0.33, -0.11), (0.33, 0.11)))]
    tower += [lathe([(0.70, 0.0), (0.66, 0.06), (0.40, 0.24), (0.14, 0.50), (0.03, 0.62), (0.0, 0.62)], "slate", 4, (0, 0, 2.84), turned((0, 0, 45)), 28, 0.03, smooth_skin=False), pole([(0, 0, 3.40), (0.01, 0, 3.62)], [0.022, 0.006], "iron", 4, seed=29)]
    # The keeper, behind what was left open for his face.
    tower += [panel([(-0.25, -0.34), (0.25, -0.34), (0.25, 0.16), (0.15, 0.32), (0, 0.38), (-0.15, 0.32), (-0.25, 0.16)], 0.05, "pit", (0, -0.500, 1.20), turned((3, 0, 0)) @ turned((90, 0, 0)), 30), remains.skull((0.0, -0.535, 1.20), 0.33, (-4, 0, -6), True, 300, seed=31), *remains.claw((0.15, -0.58, 0.92), 0.18, (4, 0, -8), 0.5, 32), beam((-0.33, -0.535, 0.83), (0.33, -0.535, 0.83), 0.10, 0.10, "cave_stone", 34, cuts=0)]
    tower += [sculpted(winged_skull((0, 0, 0), 0.62, "cave_stone"), 0.030, 260, (0, -0.505, 1.86), turned((4, 0, 0)), seed=36)]
    parts = all_moved(tower, (0, 0, 0), lean) + [drift([(0, 0, 1.17, 1.15, 0.17), (-0.45, -0.40, 0.62, 0.62, 0.16), (0.50, 0.40, 0.60, 0.60, 0.13)], "mud", 40, 200, 0.12)]
    parts += [part for index, (x, y) in enumerate(((-0.42, -0.86), (-0.22, -0.96), (0.40, -0.90))) for part in remains.candle((x, y, 0.10), 0.13 + 0.05 * (index % 2), 0.040, 44 + index)] + [remains.skull((0.72, -0.72, 0.20), 0.25, (-16, 8, 24), True, 230, "old_bone", 50), *reeds([(-0.98, 0.10), (0.92, 0.45), (0.98, -0.35)], 0.70, 52), *rubble([(-0.75, 0.72, 0.06, 0.15), (0.15, 1.05, 0.05, 0.14)], 60, "cave_stone")]
    parts += [remains.rag(((-0.52, -0.585, 0.95), (-0.24, -0.590, 0.97)), 0.70, "weed", 64, 5, 5, 0.03, ragged=0.7), remains.rag(((0.44, -0.47, 2.24), (0.68, -0.46, 2.22)), 0.62, "weed", 65, 4, 5, 0.03, ragged=0.7)]
    return Prop(parts, 1024, mud=0.55, moss=0.7, shade_reach=0.5, stains=(Stain("soot", (0.27, 0, 2.9), (0.45, 0.45, 0.16)),))


SHAPES = {
    "grim_boardwalk": boardwalk,
    "grim_bog_fungus": bog_fungus,
    "grim_bog_pool": bog_pool,
    "grim_drowning_man": drowning_man,
    "grim_marsh_tomb": marsh_tomb,
    "grim_root_arch": root_arch,
    "grim_stone_toad": stone_toad,
    "grim_sunken_idol": sunken_idol,
}
