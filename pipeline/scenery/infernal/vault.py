"""Mammon's vaults, and the black jokes left about in them."""
import numpy as np

import remains
from forms import ball, cut_off, limb
from goods import chest
from graves import fluted
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from things import bell as great_bell
from timber import band, beam, boards, shingled
from treasure import candlestick, coins, goblet
from walls import FRONT, facing
from woods import face_of

from infernal.bits import CLAY, arm, beast_paw, noble_face, put, ring, rubble, screaming, spikes
from infernal.chapel import book, running
from infernal.tombs import unlit


def coin(at: tuple[float, float, float], radius: float, turn: tuple[float, float, float], seed: int, paint: str = "old_gold") -> Part:
    return lathe([(0.0, -0.10 * radius), (radius * 0.94, -0.10 * radius), (radius, -0.05 * radius), (radius, 0.05 * radius), (radius * 0.94, 0.10 * radius), (radius * 0.80, 0.07 * radius), (0.0, 0.07 * radius)], paint, 14, at, turned(turn), seed, 0.03)


def strewn(places: list[tuple[float, float, float]], seed: int) -> list[Part]:
    """Loose coins, each lying its own way."""
    rng = np.random.default_rng(seed)
    return [lathe([(0.0, -0.007), (0.036, -0.007), (0.036, 0.007), (0.0, 0.007)], "old_gold", 7, at, turned((rng.uniform(-50, 50), rng.uniform(-50, 50), 0)), seed + index) for index, at in enumerate(places)]


def crown(at: tuple[float, float, float], size: float, turn: tuple[float, float, float], seed: int) -> list[Part]:
    """A crown whose points are bent, some gone."""
    made = [band(1.0, (0, 0, 0.0), 0.34, 0.05, sides=12, seed=seed).but(paint="old_gold")]
    made += [pole([(np.cos(each), np.sin(each), 0.12), (1.05 * np.cos(each), 1.05 * np.sin(each), 0.75)], [0.16, 0.03], "old_gold", 4, seed=seed + 1 + index) for index, each in enumerate(np.arange(8) * 0.785) if index != 5]
    return all_moved([part.but(points=part.points * size) for part in made], at, turned(turn))


def coin_heap() -> Prop:
    """A drift of gold, what it was taken from, and one who couldn't stop digging in it."""
    parts = [coins((0, 0, 0), 0.88, 0.52, 10, "hoard"), coins((-0.62, -0.28, 0), 0.46, 0.34, 11, "hoard"), coins((0.70, 0.22, 0), 0.40, 0.30, 12, "hoard")]
    parts += [remains.skull((-0.30, -0.50, 0.42), 0.27, (-18, 0, -14), True, 260, seed=14), *crown((-0.30, -0.47, 0.555), 0.125, (-18, 0, -14), 15), goblet((0.40, -0.36, 0.44), 24, "silver", turned((16, 12, 0))), goblet((0.62, -0.30, 0.30), 25, "old_gold", turned((70, 0, 30)))]
    parts += unlit(candlestick((0.16, 0.18, 0.46), 0.66, 26, "old_gold")) + [arm((0.05, -0.50, 0.26), (34, 0, 12), 0.46, 30, "dead_skin", 220, 1.1), *remains.claw((-0.78, -0.10, 0.34), 0.20, (4, -20, -10), 0.7, 31)]
    rng = np.random.default_rng(32)
    ring_of = [(float(1.0 * np.cos(turn) * out), float(0.70 * np.sin(turn) * out), 0.012) for turn, out in zip(rng.uniform(0, 6.28, 26), rng.uniform(0.86, 1.04, 26))]
    top = [(float(x), float(y), float(0.53 * np.sqrt(max(0.0, 1 - (x / 0.88) ** 2 - (y / 0.70) ** 2)) + 0.012)) for x, y in rng.uniform((-0.6, -0.5), (0.6, 0.4), (22, 2))]
    parts += strewn(ring_of + top, 40) + [pole([(0.30, 0.34, 0.30), (0.62, 0.48, 0.62)], [0.022, 0.018], "silver", 5, seed=90), beam((0.24, 0.31, 0.22), (0.44, 0.40, 0.45), 0.05, 0.012, "silver", 91, cuts=0), *remains.chain([(-0.72, -0.62, 0.14), (-0.42, -0.70, 0.10), (-0.10, -0.66, 0.14)], 0.05, 92, "old_gold")]
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.25, stains=(Stain("blood", (0.02, -0.68, 0.24), (0.22, 0.14, 0.12)),))


def strongbox() -> Prop:
    """An iron-bound chest so full that it can't be shut; it has shut on somebody's fingers before."""
    wide, deep, high = 1.30, 0.74, 0.62
    parts = [beam((0, 0, 0.05), (0, 0, high - 0.06), wide - 0.10, deep - 0.10, "pit", 9, bend=0, rough=0, cuts=0), *boards((-wide / 2, -deep / 2, 0.04), (0, 0, high - 0.04), (wide, 0, 0), 3, 0.05, "dark_wood", 10, 0.0, 0.03), *boards((-wide / 2, deep / 2, 0.04), (0, 0, high - 0.04), (wide, 0, 0), 3, 0.05, "dark_wood", 14, 0.0, 0.03)]
    parts += [part for side in (-1, 1) for part in boards((side * (wide / 2 - 0.02), -deep / 2, 0.04), (0, 0, high - 0.04), (0, deep, 0), 3, 0.05, "dark_wood", 18 + side * 4, 0.0, 0.03)]
    parts += [beam((x, -deep / 2 - 0.030, 0.02), (x, -deep / 2 - 0.030, high + 0.02), 0.13, 0.025, "iron", 26 + index, cuts=0) for index, x in enumerate((-0.54, 0.0, 0.54))] + [beam((side * (wide / 2 + 0.012), y, 0.02), (side * (wide / 2 + 0.012), y, high + 0.02), 0.12, 0.025, "iron", 30 + index, (side, 0, 0), cuts=0) for index, (side, y) in enumerate((side, y) for side in (-1, 1) for y in (-0.27, 0.27))]
    parts += [remains.nail((x, -deep / 2 - 0.048, z), FRONT, 0.020, 36 + index) for index, (x, z) in enumerate((x, z) for x in (-0.54, 0.0, 0.54) for z in (0.10, 0.52) if x or z < 0.3)] + [beast_paw((x, y, 0.0), 0, 0.12, 44 + index, "iron", 70) for index, (x, y) in enumerate(((-0.55, -0.32), (0.55, -0.32)))]
    # The lock is a face; the key went into its mouth.
    parts += [screaming((0, -deep / 2 - 0.02, 0.44), 0.34, (0, 0, 0), "old_bronze", 46, 260, 0.6)]
    # The lid thrown back, its inside spiked.
    lid = [beam((-wide / 2, 0, y), (wide / 2, 0, y), 0.20, 0.06, "dark_wood", 50 + index, (0, -1, 0), 0, 0.02, 0) for index, y in enumerate((0.11, 0.31, 0.51))] + [beam((x, 0.045, 0.0), (x, 0.045, 0.62), 0.12, 0.025, "iron", 54 + index, (0, 1, 0), cuts=0) for index, x in enumerate((-0.54, 0.0, 0.54))] + [beam((-wide / 2, -0.03, 0.61), (wide / 2, -0.03, 0.61), 0.05, 0.12, "iron", 57, cuts=0)]
    lid += spikes([((x, -0.02, z), (x, -0.13, z - 0.01)) for x in (-0.42, -0.14, 0.14, 0.42) for z in (0.24, 0.46)], 0.022, 58)
    parts += all_moved(lid, (0, deep / 2 + 0.04, high + 0.03), turned((-16, 0, 0)))
    parts += [coins((0, 0.0, high - 0.12), 0.56, 0.32, 70, "hoard"), goblet((-0.34, -0.10, high + 0.02), 72, "silver", turned((20, -20, 0))), *crown((0.26, -0.08, high + 0.14), 0.115, (-24, 14, 0), 73), *unlit(candlestick((0.02, 0.14, high + 0.08), 0.62, 82, "silver")), coins((0.44, -0.40, 0.0), 0.15, 0.07, 84, "hoard")]
    parts += [part for index, x in enumerate((-0.30, -0.24, -0.18)) for part in [pole([(x, -deep / 2 + 0.02, high + 0.005), (x, -deep / 2 - 0.05, high + 0.012), (x + 0.004, -deep / 2 - 0.062, high - 0.05)], [0.013, 0.013, 0.008], "dead_skin", 5, seed=90 + index)]] + strewn([(0.30, -0.42, 0.01), (0.58, -0.36, 0.01), (0.24, -0.38, 0.01), (-0.10, -0.41, 0.01)], 94) + running([(-0.24, -deep / 2 - 0.050, high - 0.02, 0.22)], 99)
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.25, stains=(Stain("blood", (-0.24, -deep / 2, high - 0.05), (0.14, 0.10, 0.16)),))


def vault_pillar() -> Prop:
    """A gilded pillar of Mammon's counting house, held up by those who owed him."""
    parts = [beam((0, 0, 0.0), (0, 0, 0.24), 1.02, 1.02, "cave_stone", 10, bend=0, rough=0.04, cuts=0), beam((0, 0, 0.22), (0, 0, 0.34), 0.86, 0.86, "black_marble", 11, bend=0, rough=0.03, cuts=0), ring((0, 0, 0.40), 0.36, 0.075, (0, 0, 0), "old_gold", 16, 12, 6)]
    parts += [fluted((0, 0, 0.36), (0, 0, 2.96), 0.355, 13, 12, 5, False).but(paint="black_marble")]
    parts += [part for index, z in enumerate((1.02, 2.30)) for part in (band(0.360 - 0.02 * index, (0, 0, z), 0.15, 0.03, sides=16, seed=14 + index).but(paint="old_gold"), *[remains.skull(((0.355 - 0.02 * index) * np.cos(turn), (0.355 - 0.02 * index) * np.sin(turn), z), 0.19, (0, 0, float(np.degrees(turn)) + 90), False, 150, "old_gold", 16 + index * 8 + place) for place, turn in enumerate(np.arange(6) * 1.0472 - 1.5708)])]
    # The capital: four bent backs under the slab.
    capital = [ball((0, 0, 3.02), (0.36, 0.36, 0.20), CLAY, "old_gold"), ball((0, 0, 3.24), (0.50, 0.50, 0.16), CLAY, "old_gold", melt=0.08)]
    for turn in np.radians((-45, 45, 135, 225)):
        looks = float(np.degrees(turn)) + 90
        out = np.array((np.cos(turn), np.sin(turn), 0.0))
        capital += put(noble_face("old_gold"), tuple(out * 0.50 + (0, 0, 3.12)), 0.30, (8, 0, looks))
        side = np.array((-np.sin(turn), np.cos(turn), 0.0))
        capital += [limb([tuple(out * 0.40 + side * way * 0.10 + (0, 0, 2.98)), tuple(out * 0.52 + side * way * 0.26 + (0, 0, 3.10)), tuple(out * 0.50 + side * way * 0.20 + (0, 0, 3.34))], [0.062, 0.055, 0.050], CLAY, "old_gold", melt=0.03) for way in (-1, 1)]
    parts += [sculpted(capital, 0.042, 1300, seed=40), beam((0, 0, 3.33), (0, 0, 3.50), 1.10, 1.10, "cave_stone", 41, bend=0, rough=0.04, cuts=0)]
    parts += remains.chain([(0.34, -0.16, 1.62), (0.12, -0.42, 1.36), (-0.20, -0.36, 1.50), (-0.34, -0.14, 1.70)], 0.10, 44) + remains.claw((0.10, -0.42, 1.30), 0.20, (178, 0, 0), 0.8, 48) + remains.claw((-0.10, -0.42, 1.36), 0.20, (182, 0, 0), 0.7, 49) + [coins((0.32, -0.42, 0.24), 0.15, 0.07, 50, "hoard"), *remains.candle((-0.38, -0.40, 0.24), 0.14, 0.036, 52)] + strewn([(0.14, -0.46, 0.25), (0.44, -0.30, 0.25)], 54)
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (0, -0.36, 1.2), (0.2, 0.12, 0.5)), Stain("soot", (-0.3, -0.35, 0.8), (0.15, 0.15, 0.4))))


def soul_scales() -> Prop:
    """The scales souls are weighed on, a blindfolded judge for their post; the gold is always heavier."""
    robe = [limb([(0, 0, 0.20), (0, 0, 0.85), (0, 0, 1.36), (0, 0, 1.66)], [(0.25, 0.20), (0.155, 0.125), (0.175, 0.115), (0.13, 0.09)], CLAY, "old_bronze"), *put(noble_face("old_bronze"), (0, -0.01, 1.92), 0.36), limb([(0, 0, 1.64), (0, 0, 1.78)], [0.065, 0.06], CLAY, "old_bronze", melt=0.04)]
    robe += [limb([(0.15 * np.sin(turn), -0.115 * np.cos(turn), 1.0), (0.215 * np.sin(turn), -0.165 * np.cos(turn), 0.60), (0.275 * np.sin(turn), -0.215 * np.cos(turn), 0.20)], [0.022, 0.030, 0.045], CLAY, "old_bronze", melt=0.03) for turn in np.radians(np.arange(15, 375, 36))]
    robe += [limb([(side * 0.15, 0, 1.56), (side * 0.32, -0.04, 1.78), (side * 0.15, -0.02, 2.16), (side * 0.05, 0, 2.34)], [0.062, 0.050, 0.038, 0.034], CLAY, "old_bronze", melt=0.04) for side in (-1, 1)] + [limb([(0.150 * np.sin(turn), -0.175 * np.cos(turn), 1.945) for turn in np.linspace(-1.9, 1.9, 9)], [(0.022, 0.034)] * 9, CLAY, "red_cloth", melt=0.005)]
    parts = [beam((0, 0, 0.0), (0, 0, 0.20), 0.92, 0.72, "cave_stone", 10, bend=0, rough=0.05, cuts=0), sculpted(robe, 0.030, 1300, seed=11)]
    parts += [pole([(-1.05, 0, 2.56), (0, 0, 2.39), (1.05, 0, 2.14)], [0.032, 0.050, 0.032], "old_bronze", 7, 1, 12), sculpted([ball((0, 0, 0), (0.10, 0.09, 0.10), CLAY, "old_gold")], 0.03, 80, (0, 0, 2.40), seed=13)]
    for index, (x, top, low) in enumerate(((-1.0, 2.52, 1.25), (1.0, 2.14, 0.85))):
        parts += [part for each in range(3) for part in remains.chain([(x, 0, top), (x + 0.36 * np.cos(each * 2.094 + 0.5), 0.36 * np.sin(each * 2.094 + 0.5), low + 0.14)], 0.115, 20 + index * 9 + each * 3)] + [ring((x, 0, top + 0.02), 0.045, 0.012, (90, 0, 0), "old_bronze", 8, 40 + index)]
        parts.append(lathe([(0.0, 0.0), (0.18, 0.02), (0.33, 0.08), (0.41, 0.15), (0.425, 0.15), (0.34, 0.055), (0.18, -0.01), (0.0, -0.03)][::-1], "old_bronze", 14, (x, 0, low), seed=42 + index))
    parts += [remains.skull((-1.0, -0.02, 1.43), 0.30, (-8, 0, 8), True, 300, seed=46), coins((1.0, 0, 0.90), 0.27, 0.18, 48, "hoard"), *strewn([(0.86, -0.20, 1.06), (1.14, -0.12, 1.05), (0.98, 0.12, 1.08), (0.70, -0.50, 0.01), (1.10, -0.42, 0.01)], 50), *remains.parchment((0, -0.375, 0.17), FRONT, 0.34, 0.16, 58)]
    return Prop(parts, 1024, mud=0.15, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (-1.0, 0, 1.28), (0.40, 0.40, 0.08)), Stain("blood", (0, -0.16, 1.80), (0.12, 0.10, 0.14))))


def ledger_desk() -> Prop:
    """The clerk of sins' desk: the great book open, written in red, and more scrolls than anyone will answer for."""
    parts = [beam((0, 0.10, 0.06), (0, 0.10, 1.04), 1.02, 0.62, "dark_wood", 10, bend=0, rough=0.02, cuts=0), beam((0, 0.10, 0.0), (0, 0.10, 0.10), 1.14, 0.74, "dark_wood", 11, bend=0, rough=0.04, cuts=0), *[beam((side * 0.53, -0.21, 0.08), (side * 0.53, -0.21, 1.05), 0.10, 0.10, "wood", 13 + side, cuts=1) for side in (-1, 1)]]
    parts += boards((-0.44, -0.235, 0.14), (0.88, 0, 0), (0, 0, 0.84), 4, 0.03, "wood", 16, 0.0, 0.04) + [screaming((0, -0.23, 0.60), 0.44, (0, 0, 0), "dark_wood", 20, 300, 0.55)]
    parts += [beam((0, -0.40, 1.02), (0, 0.46, 1.30), 1.24, 0.065, "wood", 22, (0, -0.31, 0.95), 0, 0.03, 0), beam((-0.62, -0.42, 1.045), (0.62, -0.42, 1.045), 0.09, 0.05, "dark_wood", 23, cuts=0)]
    parts += book((0, 0.0, 1.20), 18, 24, 1.18) + [pole([(0.46, 0.20, 1.30), (0.50, 0.26, 1.46), (0.56, 0.36, 1.70)], [0.007, 0.008, 0.003], "bone", 4, seed=30), panel([(0.0, 0.0), (0.05, 0.12), (0.05, 0.26), (0.0, 0.38), (-0.035, 0.24), (-0.03, 0.10)], 0.006, "black_cloth", (0.49, 0.245, 1.36), turned((0, 0, 30)) @ turned((70, 0, 0)), 31), lathe([(0.055, 0.0), (0.060, 0.03), (0.030, 0.06), (0.036, 0.075), (0.0, 0.06)], "ink", 8, (0.44, 0.18, 1.255), seed=32)]
    parts += unlit(remains.candle((-0.48, 0.38, 1.29), 0.28, 0.050, 34)) + [remains.skull((-0.46, 0.10, 1.32), 0.20, (-14, 0, 14), False, 190, seed=36)]
    # The scroll of one man's sins runs over the edge and over the floor.
    path = [(0.34, -0.10, 1.16), (0.36, -0.40, 1.06), (0.37, -0.47, 0.92), (0.36, -0.44, 0.45), (0.38, -0.47, 0.08), (0.42, -0.60, 0.022), (0.46, -0.84, 0.020)]
    for index, (start, end) in enumerate(zip(path, path[1:])):
        run = np.array(end) - np.array(start)
        parts.append(beam(start, end, 0.30, 0.012, "parchment", 40 + index, tuple(np.cross((1, 0, 0), run) * -1.0), 0, 0.01, 0))
    parts += [pole([(0.30, -0.85, 0.035), (0.62, -0.83, 0.035)], [0.030, 0.030], "parchment", 6, seed=48)] + [pole([(x, y, z), (x + 0.30 * np.cos(turn), y + 0.30 * np.sin(turn), z + lift)], [0.032, 0.032], "parchment", 6, seed=50 + index) for index, (x, y, z, turn, lift) in enumerate(((-0.58, -0.46, 0.035, 0.3, 0.0), (-0.50, -0.56, 0.035, 0.1, 0.0), (-0.50, -0.50, 0.095, 0.25, 0.0), (0.02, -0.40, 0.035, -0.5, 0.0)))]
    parts += remains.claw((0.18, -0.30, 1.19), 0.18, (62, 0, -12), 0.7, 60, "bone", 0.9) + remains.chain([(-0.30, -0.42, 1.03), (-0.42, -0.48, 0.70), (-0.30, -0.46, 0.44)], 0.07, 62) + remains.shackle((-0.30, -0.46, 0.38), 0.055, 0.013, (90, 0, 0), 64)
    return Prop(parts, 1024, mud=0.15, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.2, 0.0, 1.24), (0.22, 0.20, 0.07)), Stain("soot", (-0.48, 0.38, 1.35), (0.10, 0.10, 0.10))))


def mousetrap() -> Prop:
    """A mousetrap for people, baited with a coin as big as a plate, one of its last guests still in it."""
    parts = boards((-0.75, -1.18, 0.09), (1.50, 0, 0), (0, 2.36, 0), 5, 0.10, "wood", 10, 0.02, 0.04, broken=(4,)) + [beam((-0.74, y, 0.045), (0.74, y, 0.045), 0.16, 0.09, "dark_wood", 16 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.92, 0.0, 0.92))]
    # The bow stands up behind, its teeth forward.
    bow = [(-0.62, 0.10, 0.26), (-0.63, 0.55, 0.48), (-0.62, 0.98, 0.62), (0.62, 0.98, 0.62), (0.63, 0.55, 0.48), (0.62, 0.10, 0.26)]
    parts += [pole(bow, [0.036] * 6, "iron", 6, seed=20)] + spikes([((x, 0.98, 0.63), (x, 0.86, 0.735)) for x in np.linspace(-0.52, 0.52, 9)] + [((side * 0.62, y, z), (side * 0.52, y - 0.05, z + 0.12)) for side in (-1, 1) for y, z in ((0.42, 0.42), (0.68, 0.53))], 0.026, 22)
    coil = [(-0.60 + 1.20 * share, 0.10 + 0.085 * np.cos(share * 75.4), 0.255 + 0.085 * np.sin(share * 75.4)) for share in np.linspace(0, 1, 73)]
    parts += [pole(coil, [0.021] * 73, "iron", 4, seed=40), pole([(-0.72, 0.10, 0.255), (0.72, 0.10, 0.255)], [0.030, 0.030], "iron", 6, seed=41), *[beam((side * 0.70, 0.10, 0.12), (side * 0.70, 0.10, 0.32), 0.12, 0.07, "iron", 43 + side, (side, 0, 0), cuts=0) for side in (-1, 1)]]
    parts += [pole([(0.03, 1.04, 0.62), (0.0, 0.40, 0.44), (0.0, -0.38, 0.27)], [0.020, 0.022, 0.018], "iron", 5, seed=46), beam((-0.30, -0.60, 0.185), (0.30, -0.60, 0.200), 0.50, 0.035, "old_bronze", 47, (0, 0, 1), 0, 0.03, 0), pole([(-0.10, -0.50, 0.20), (0.0, -0.56, 0.30), (0.10, -0.50, 0.20)], [0.014] * 3, "iron", 4, seed=48)]
    parts += [coin((0, -0.62, 0.46), 0.27, (82, 0, -14), 50), sculpted(noble_face("old_gold"), 0.055, 200, (-0.004, -0.600, 0.46), turned((0, 0, -14)), 0.28, 51)]
    # Somebody's hand and forearm, left when the rest pulled away.
    parts += [*remains.claw((0.36, -0.36, 0.24), 0.26, (74, 0, 164), 1.3, 60, "bone", 0.8), remains.skull((-0.46, 0.46, 0.29), 0.27, (-16, 8, -30), True, 250, seed=62), *remains.ribs((0.18, 0.52, 0.27), 0.42, (-78, 0, 70), 5, 63), *strewn([(0.42, -0.84, 0.150), (-0.42, -0.78, 0.150), (-0.30, -0.98, 0.150)], 66)]
    return Prop(parts, 1024, mud=0.25, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (0.30, -0.80, 0.14), (0.36, 0.30, 0.05)), Stain("blood", (-0.3, -0.95, 0.14), (0.28, 0.20, 0.05)), Stain("blood", (0.1, 0.45, 0.15), (0.42, 0.42, 0.10)), Stain("blood", (0.2, 0.95, 0.66), (0.35, 0.12, 0.12))))


def shrine() -> Prop:
    """A roadside shrine to the wrong side: a goat's head in it, lit by those who hope to be passed over."""
    parts = [lathe([(0.0, 0.20), (0.62, 0.20), (0.69, 0.15), (0.72, 0.0)], "cave_stone", 8, seed=10, rough=0.05, smooth_skin=False), beam((0, 0.10, 0.18), (0, 0.10, 1.38), 0.36, 0.32, "crag", 11, bend=0, rough=0.06, cuts=2, narrow=0.86), beam((-0.52, 0.08, 1.38), (0.52, 0.08, 1.38), 0.60, 0.11, "cave_stone", 12, (0, 0, 1), 0, 0.05, 0)]
    parts += [screaming((0, -0.05, 0.92), 0.50, (0, 0, 0), "crag", 13, 320, 0.55)]
    parts += boards((-0.45, 0.32, 1.42), (0.90, 0, 0), (0, 0, 0.86), 4, 0.05, "dark_wood", 14, 0.0, 0.03) + [part for side in (-1, 1) for part in boards((side * 0.45, -0.14, 1.42), (0, 0.46, 0), (0, 0, 0.82), 2, 0.05, "dark_wood", 20 + side * 3, 0.0, 0.04)] + [beam((0, 0.10, 1.42), (0, 0.10, 2.24), 0.82, 0.38, "pit", 28, bend=0, rough=0, cuts=0)] + [beam((side * 0.44, -0.17, 1.42), (side * 0.44, -0.17, 2.26), 0.10, 0.10, "wood", 30 + side, cuts=1) for side in (-1, 1)]
    parts += [panel([(-0.52, 2.20), (0.52, 2.20), (0.0, 2.64)], 0.06, "dark_wood", (0, -0.16, 0), facing(FRONT), 33), panel([(-0.52, 2.20), (0.52, 2.20), (0.0, 2.64)], 0.06, "dark_wood", (0, 0.32, 0), facing((0, 1, 0)), 34)]
    for side in (-1, 1):
        ridge = ((0, -0.36, 2.70), (0, 0.46, 2.70)) if side > 0 else ((0, 0.46, 2.70), (0, -0.36, 2.70))
        eaves = ((side * 0.72, -0.38, 2.16), (side * 0.72, 0.48, 2.16)) if side > 0 else ((side * 0.72, 0.48, 2.16), (side * 0.72, -0.38, 2.16))
        parts += shingled(ridge, eaves, 4, "slate", 36 + side, 0.05, 6)
    parts += remains.beast_skull((0, -0.24, 1.78), 0.52, (-6, 0, 0), 480, 42)
    parts += [part for index, (x, tall, lit) in enumerate(((-0.36, 0.30, False), (0.0, 0.20, True), (0.34, 0.34, True), (-0.20, 0.10, True), (0.17, 0.12, True))) for part in (remains.candle if lit else lambda *each: unlit(remains.candle(*each)))((x, -0.46, 0.20), tall, 0.044, 46 + index * 2)] + [part for x, tall in ((-0.34, 0.09), (0.35, 0.12)) for part in remains.candle((x, -0.20, 1.43), tall, 0.026, 60 + int(x * 10))]
    parts += [*remains.parchment((-0.22, -0.10, 1.32), (0, -1, 0), 0.14, 0.24, 64), *remains.parchment((0.25, -0.24, 1.40), (0, -1, 0), 0.13, 0.20, 66), *remains.claw((0.46, -0.40, 0.22), 0.17, (-84, 0, 40), 0.6, 68), coins((-0.05, -0.60, 0.17), 0.09, 0.03, 70, "hoard"), remains.rag(((-0.40, -0.23, 2.20), (0.40, -0.23, 2.20)), 0.20, "red_cloth", 71, 9, 3, 0.05, ragged=0.6), *running([(0.0, -0.40, 1.42, 0.22), (0.10, -0.24, 1.36, 0.30)], 74)]
    return Prop(parts, 1024, mud=0.3, moss=0.35, shade_reach=0.4, stains=(Stain("blood", (0.03, -0.25, 1.40), (0.26, 0.16, 0.20)), Stain("soot", (0, -0.10, 2.2), (0.30, 0.20, 0.20))))


def bell() -> Prop:
    """A great cracked bell in its frame, for calling the damned to work."""
    parts = [beam((side * 1.02, 0, 0.0), (side * 1.0, 0, 2.74), 0.24, 0.24, "dark_wood", 10 + side, cuts=2, rough=0.08) for side in (-1, 1)] + [beam((side * 1.0, y * 0.66, 0.0), (side * 1.0, y * 0.10, 1.66), 0.14, 0.14, "wood", 14 + index, (side, 0, 0), cuts=1) for index, (side, y) in enumerate((side, y) for side in (-1, 1) for y in (-1, 1))] + [beam((-1.25, 0, 2.64), (1.25, 0, 2.66), 0.28, 0.27, "wood", 20, cuts=2, rough=0.08), *[beam((side * 1.0, -0.72, 0.06), (side * 1.0, 0.72, 0.06), 0.20, 0.13, "dark_wood", 22 + side, (0, 0, 1), cuts=0) for side in (-1, 1)]]
    parts += great_bell((0, 0, 2.42), 1.80, 26, "old_bronze") + [beam((-0.18, 0, 2.60), (0.18, 0, 2.60), 0.34, 0.34, "iron", 30, cuts=0), band(0.525, (0, 0, 1.70), 0.07, 0.02, sides=14, seed=31), *[screaming((0.53 * np.sin(turn), -0.53 * np.cos(turn), 1.60), 0.34, (-10, 0, float(np.degrees(turn))), "old_bronze", 32 + index, 220, 0.5) for index, turn in enumerate((-1.15, 1.35))]]
    # The crack, from its lip up.
    crack = [(0.10, 1.045), (0.205, 1.28), (0.25, 1.45), (0.20, 1.66), (0.185, 1.86)]
    around = [(x, -np.interp(z, (1.04, 1.14, 1.41, 1.81, 2.03), (0.808, 0.75, 0.595, 0.511, 0.488)) * np.sqrt(max(0.0, 1 - (x / 0.8) ** 2)) - 0.006, z) for x, z in crack]
    parts += [pole(around, [0.050, 0.036, 0.026, 0.020, 0.004], "hollow", 4, seed=40)]
    parts += [remains.rope([(0.50, 0, 2.62), (0.78, -0.30, 1.90), (0.80, -0.34, 1.10), (0.82, -0.32, 0.52)], 0.024, 3, 44), remains.skull((-1.02, -0.18, 2.10), 0.26, (-4, 0, -8), True, 230, seed=45), *remains.parchment((1.0, -0.13, 1.52), FRONT, 0.22, 0.34, 46), *remains.shackle((-0.98, -0.16, 0.92), 0.055, 0.013, (90, 0, 0), 48), *remains.chain([(-0.98, -0.16, 1.40), (-0.98, -0.18, 1.00)], 0.075, 50), *rubble([(0.42, -0.30, 0.03, 0.09)], 54, "old_bronze", 30)]
    return Prop(parts, 1024, mud=0.35, moss=0.2, shade_reach=0.4, stains=(Stain("blood", (0.8, -0.32, 0.9), (0.10, 0.10, 0.45)),))


def harp() -> Prop:
    """Bosch's harp, a story high: a sinner is meant to be strung on it, and the hooks for that are ready."""
    parts = [beam((-0.78, 0, 0.10), (0.92, 0, 0.10), 0.66, 0.20, "dark_wood", 10, (0, 0, 1), 0, 0.05, 1), beam((0.62, 0, 0.16), (0.24, 0, 2.86), 0.58, 0.52, "wood", 11, (0, -1, 0), 0.0, 0.04, 2, narrow=0.60)]
    parts += [ring((x, side * wide, z), 0.075 - 0.012 * index, 0.013, (90, 0, 0), "old_gold", 10, 12 + index * 2 + (side > 0)) for index, (x, z, wide) in enumerate(((0.56, 0.72, 0.255), (0.48, 1.32, 0.23), (0.40, 1.90, 0.20))) for side in (-1, 1)] + [panel([(0.055 * np.cos(turn), 0.055 * np.sin(turn)) for turn in np.arange(8) * 0.785], 0.012, "hollow", (x, -wide - 0.004, z), facing(FRONT), 20 + index) for index, (x, z, wide) in enumerate(((0.56, 0.72, 0.252), (0.48, 1.32, 0.228), (0.40, 1.90, 0.200)))]
    # The pillar is a woman's body stretched into a column, her mouth open: she keeps the pitch.
    pillar = [limb([(-0.76, 0, 0.18), (-0.86, 0, 0.90), (-0.88, 0, 1.70), (-0.94, 0, 2.30), (-0.98, 0, 2.72)], [0.105, 0.075, 0.105, 0.085, 0.075], CLAY, "old_gold"), *put(screaming_forms(), (-0.985, -0.03, 2.96), 0.44, (0, 0, -30)), *[limb([(-0.96, side * 0.06, 2.52), (-0.80, side * 0.16, 2.30), (-0.90, side * 0.10, 1.96)], [0.045, 0.036, 0.028], CLAY, "old_gold", melt=0.03) for side in (-1, 1)]]
    pillar += [limb([(-0.90, 0, 2.88), (-0.66, 0, 2.86), (-0.42, 0, 2.60), (-0.14, 0, 2.62), (0.08, 0, 2.84), (0.28, 0, 2.90)], [0.085, 0.080, 0.075, 0.075, 0.080, 0.095], CLAY, "old_gold", melt=0.05)]
    parts += [sculpted(pillar, 0.034, 1300, seed=30)]
    for step in range(7):
        share = (step + 0.5) / 7
        x = -0.78 + share * 0.96
        top = float(np.interp(x, (-0.90, -0.66, -0.42, -0.14, 0.08, 0.28), (2.82, 2.79, 2.54, 2.56, 2.77, 2.82)))
        low = (x + 0.24 + share * 0.10, 0, 0.35 + share * 0.95)
        parts += [pole([(x, 0, top), low], [0.0085, 0.0085], "bandage" if step != 4 else "gore", 4, seed=40 + step), remains.nail((x, -0.075, top + 0.05), FRONT, 0.022, 50 + step)]
    parts += remains.shackle((-0.42, 0, 2.44), 0.060, 0.014, (0, 0, -90), 60) + remains.shackle((-0.12, 0, 2.46), 0.060, 0.014, (0, 0, -90), 62) + remains.shackle((0.0, -0.36, 0.23), 0.065, 0.015, (90, 0, 0), 64) + [remains.skull((-0.40, -0.18, 0.32), 0.24, (-12, 0, -10), True, 230, seed=66), *remains.claw((0.30, -0.24, 0.24), 0.20, (-70, 0, 30), 0.7, 67), *remains.candle((0.80, -0.22, 0.20), 0.12, 0.036, 68)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (-0.25, 0, 0.25), (0.5, 0.3, 0.15)), Stain("blood", (-0.3, 0, 1.9), (0.35, 0.05, 0.5))))


def treasure() -> Prop:
    """A heap of gold with a chest sunk in it, and those who came to fetch it."""
    parts = [sculpted([ball((0, 0.05, 0.0), (0.92, 0.82, 0.36), CLAY, "hoard"), ball((-0.22, 0.16, 0.18), (0.52, 0.48, 0.32), CLAY, "hoard", melt=0.12), ball((0.44, -0.20, 0.08), (0.42, 0.40, 0.26), CLAY, "hoard", melt=0.10), cut_off((0, 0, -0.02), (0, 0, -1), 0.8, CLAY, "hoard")], 0.055, 620, seed=10)]
    parts += all_moved(chest((0, 0, 0), 0, 20, 0.86, True, "dark_wood", "hoard"), (-0.10, 0.14, 0.36), turned((8, -12, -14))) + [screaming((-0.06, -0.13, 0.60), 0.22, (8, 0, -14), "old_bronze", 40, 200, 0.6)]
    parts += [*crown((0.40, -0.16, 0.44), 0.135, (-20, 18, 0), 44), goblet((-0.52, -0.30, 0.34), 56, "silver", turned((24, -26, 0))), goblet((0.66, 0.24, 0.22), 57, "old_gold", turned((70, 0, 40))), *unlit(candlestick((0.26, 0.42, 0.34), 0.60, 60, "silver")), lathe([(0.0, 0.0), (0.19, 0.012), (0.21, 0.035), (0.15, 0.022), (0.0, 0.016)], "silver", 14, (0.10, -0.52, 0.25), turned((38, 0, 10)), 68)]
    # Who came for it: a hand that still holds some, and a skull with a coin on each eye.
    parts += [arm((-0.60, -0.46, 0.10), (-34, -18, 0), 0.50, 70, triangles=250, grip=1.5), remains.skull((0.62, -0.52, 0.22), 0.27, (-30, 0, 18), True, 260, seed=71), *[coin((0.62 + side * 0.05, -0.655, 0.275), 0.034, (62, 0, 18), 72 + side) for side in (-1, 1)], *remains.claw((-0.14, -0.72, 0.16), 0.19, (-74, 0, 10), 1.3, 75)]
    rng = np.random.default_rng(15)
    parts += strewn([(0.93 * np.cos(a) * rng.uniform(0.86, 1.0), 0.84 * np.sin(a) * rng.uniform(0.9, 1.0), rng.uniform(0.012, 0.03)) for a in np.linspace(0, 2 * np.pi, 13, endpoint=False)], 80) + [coin((x, y, z), 0.062, turn, 96 + index) for index, (x, y, z, turn) in enumerate(((-0.34, -0.56, 0.24, (34, 10, 0)), (0.30, -0.56, 0.20, (28, -14, 0)), (-0.74, 0.10, 0.22, (0, -34, 0)), (0.82, -0.14, 0.18, (0, 38, 0)), (0.18, -0.36, 0.38, (24, 0, 0))))]
    return Prop(parts, 1024, mud=0.25, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (-0.55, -0.50, 0.25), (0.25, 0.22, 0.18)),))


def screaming_forms() -> list:
    """A singing head for the end of something."""
    return [*face_of("old_gold"), ball((0, 0.14, 0.10), (0.36, 0.34, 0.44), CLAY, "old_gold", melt=0.05)]


SHAPES = {
    "grim_bell": bell,
    "grim_coin_heap": coin_heap,
    "grim_harp": harp,
    "grim_ledger_desk": ledger_desk,
    "grim_mousetrap": mousetrap,
    "grim_overflowing_chest": strongbox,
    "grim_shrine": shrine,
    "grim_soul_scales": soul_scales,
    "grim_treasure": treasure,
    "grim_vault_pillar": vault_pillar,
}
