"""The devil's fair: games nobody wins, with the sinners' souls for prizes."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, all_moved, along, lathe, panel, pole, turned
from sculpted import sculpted
from straw import tufts
from timber import band, beam, boards, lid, staves, wheel
from walls import FRONT, facing
from woods import face_of

from infernal.bits import CLAY, bones, put, ring, screaming, spikes
from infernal.boats import gunwale, hull
from infernal.torment import bars

UPRIGHT = turned((90, 0, 0))
"""Lays what is made lying, round z, up against the front."""


def round_the(middle: tuple[float, float, float], reach: float, degrees: float, out: float = 0.0) -> tuple[float, float, float]:
    """A place on a wheel that faces the front, by its hours: 0 is its top."""
    a = np.radians(degrees)
    return (middle[0] + reach * np.sin(a), middle[1] - out, middle[2] + reach * np.cos(a))


def horned(at: tuple[float, float, float], size: float, seed: int, paint: str = "bone") -> list[Part]:
    """A man's skull that has grown horns."""
    x, y, z = at
    return [remains.skull(at, size, (0, 0, 0), True, 360, paint, seed), *[pole([(x + side * size * 0.34, y, z + size * 0.28), (x + side * size * 0.78, y - 0.02, z + size * 0.42), (x + side * size * 0.86, y - 0.04, z + size * 0.92)], [size * 0.13, size * 0.09, 0.006], "goat_horn", 6, 2, seed + 2 + side) for side in (-1, 1)]]


def wheel_of_fate() -> Prop:
    """A wheel of fortune twice a man's height; every field on it is a different way to lose."""
    middle = (0.0, 0.0, 1.95)
    parts = [beam((side * 0.98, 0.42, 0.0), (side * 0.10, 0.20, 2.06), 0.20, 0.17, "dark_wood", 10 + side, (0, 1, 0), cuts=2) for side in (-1, 1)] + [beam((-1.18, 0.42, 0.09), (1.18, 0.42, 0.09), 0.30, 0.18, "dark_wood", 13, (0, 1, 0), cuts=2), beam((-0.62, 0.36, 0.92), (0.62, 0.36, 0.92), 0.14, 0.10, "wood", 14, (0, 1, 0), cuts=0), pole([(0, 0.36, 1.95), (0, -0.20, 1.95)], [0.07, 0.07], "iron", 8, seed=15)]
    parts += lid(middle, 1.33, 0.09, 8, UPRIGHT, "dark_wood", 16, 24)
    # Eight fields, each its own end: blood, bone, the pit, gold, fire, water, the rope, rot.
    paints = ("red_cloth", "parchment", "black_cloth", "plague_cloth", "wine_cloth", "bandage", "violet_cloth", "weed")
    for index, paint in enumerate(paints):
        start, end = index * 45 + 1.5, index * 45 + 43.5
        rim = [((1.20 * np.sin(np.radians(a)), 1.20 * np.cos(np.radians(a)))) for a in np.linspace(end, start, 5)]
        inner = [(0.24 * np.sin(np.radians(a)), 0.24 * np.cos(np.radians(a))) for a in (start, end)]
        parts.append(panel([*rim, *inner], 0.022, paint, (0, -0.055, 1.95), facing(FRONT), 20 + index))
        parts.append(pole([round_the(middle, 0.24, index * 45, 0.07), round_the(middle, 1.24, index * 45, 0.07)], [0.020, 0.024], "iron", 4, seed=30 + index))
    signs = [remains.skull((0, 0, 0), 0.30, (0, 0, 0), True, 220, "bone", 41), *bones([((-0.15, 0, -0.15), (0.15, 0, 0.15))], 0.030, 42), *remains.shackle((0, 0, 0), 0.12, 0.022, (90, 0, 0), 43), sculpted([ball((0, 0, 0), (0.12, 0.035, 0.12), CLAY, "old_gold")], 0.03, 60, seed=44), *remains.claw((0, 0, -0.1), 0.26, (0, 0, 0), 0.4, 45), ring((0, 0, 0), 0.13, 0.026, (90, 0, 0), "rope", 10, 46), screaming((0, 0.03, 0), 0.34, (0, 0, 0), "dead_skin", 47, 220, 0.8)]
    where = (22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5)
    for sign, degrees in zip((signs[0:1], signs[1:2], signs[2:4], signs[4:5], signs[5:-2], signs[-2:-1], signs[-1:]), where):
        parts += all_moved(sign, round_the(middle, 0.80, degrees, 0.10))
    parts += [ring(middle, 1.33, 0.070, (90, 0, 0), "old_gold", 24, 50, 6), band(1.36, middle, 0.12, 0.02, UPRIGHT, 24, 51)] + [pole([round_the(middle, 1.33, a, 0.04), round_the(middle, 1.33, a, 0.26)], [0.030, 0.022], "bone", 5, seed=52 + index) for index, a in enumerate(range(0, 360, 45))]
    parts += [screaming((0, -0.20, 1.95), 0.50, (0, 0, 0), "old_bronze", 62, 360, 1.0)]
    parts += [beam((0, 0.24, 2.0), (0, 0.24, 3.44), 0.15, 0.10, "dark_wood", 63, (0, 1, 0), cuts=1), *all_moved(horned((0, 0, 0), 0.52, 64), (0, 0.02, 3.62)), remains.bone((0, -0.24, 3.40), (0, -0.22, 3.08), 0.034, 68)]
    parts += remains.chain([(0.36, -0.02, 3.52), (0.90, 0.22, 2.50), (0.94, 0.30, 0.70)], 0.11, 70) + [*remains.candle((-0.96, 0.38, 0.18), 0.14, 0.038, 74), *remains.candle((-0.80, 0.36, 0.18), 0.08, 0.034, 76), remains.skull((0.60, 0.30, 0.30), 0.25, (0, 0, 10), True, 220, seed=78)]
    return Prop(parts, 1024, mud=0.25, moss=0.05, shade_reach=0.35, stains=(Stain("blood", (0.3, -0.1, 1.3), (0.3, 0.1, 0.5)),))


def bone_dice() -> Prop:
    """Two dice of bone as big as barrels, lying as they fell: whoever threw them lost, and is under one."""
    spots = {3: ((-1, 1), (0, 0), (1, -1)), 5: ((-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)), 6: ((-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)), 2: ((-1, -1), (1, 1)), 4: ((-1, -1), (-1, 1), (1, -1), (1, 1))}
    parts = []
    for at, size, turn, faces, seed in (((-0.62, 0.05, 0.54), 1.06, (0, 0, 18), {"front": 6, "top": 5, "right": 4, "left": 3, "back": 1}, 10), ((0.74, -0.20, 0.49), 0.96, (0, 0, -24), {"front": 3, "top": 6, "right": 2, "left": 5, "back": 4}, 30)):
        half = size / 2
        forms = [slab((0, 0, 0), (half, half, half), CLAY, "great_bone", rounding=0.11 * size)]
        for face, count in faces.items():
            for u, v in spots.get(count, ((0, 0),)):
                a, b = u * size * 0.26, v * size * 0.26
                place = {"front": (a, -half, b), "back": (a, half, b), "top": (a, b, half), "left": (-half, a, b), "right": (half, a, b)}[face]
                forms.append(ball(place, 0.092 * size, CLAY, "gore", cut=True, lined=True))
        crack = [(-half, -half * 0.4, half * 0.7), (-half * 0.2, -half * 1.02, half * 0.55), (half * 0.15, -half * 1.02, half * 0.86), (half * 0.3, -half * 0.5, half * 1.02)]
        forms.append(limb(crack, [0.020, 0.018, 0.022, 0.012], CLAY, "pit", cut=True, lined=True))
        parts.append(sculpted(forms, 0.045, 1250, at, turned(turn), seed=seed))
    # The loser.
    parts += [*remains.claw((-0.16, -0.62, 0.06), 0.22, (-84, 0, 16), 1.8, 50), remains.skull((0.12, -0.74, 0.14), 0.26, (-18, 0, -14), True, 240, seed=53), *remains.ribs((0.10, -0.30, 0.10), 0.42, (-78, 0, 4), 4, 54)]
    parts += [lathe([(0.055, 0.0), (0.06, 0.012), (0.0, 0.018)], "old_gold", 9, (x, y, 0.0), seed=60 + index) for index, (x, y) in enumerate(((-0.34, -0.72), (0.34, -0.80), (0.04, -0.84)))]
    return Prop(parts, 1024, mud=0.35, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (0.05, -0.55, 0.1), (0.40, 0.25, 0.25)), Stain("blood", (0.74, -0.7, 0.75), (0.25, 0.12, 0.25))))


def card(at: tuple[float, float, float], lean: float, seed: int, sign: str) -> list[Part]:
    """A playing card as tall as a child: somebody's skin stretched in a frame of bones, its sign to the outside."""
    half, tall = 0.33, 1.03
    corners = [(-half, 0.02), (half, 0.02), (half, tall), (-half, tall)]
    made = [panel(corners, 0.022, "dead_skin", (0, 0, 0), np.eye(3, dtype=np.float32), seed)]
    made += [remains.bone((*start, 0), (*end, 0), 0.026, seed + 1 + index) for index, (start, end) in enumerate(zip(corners, corners[1:] + corners[:1]))] + [remains.lashing((x, y, 0), (0, 1, 0), 0.036, 0.055, seed + 6 + index, 5) for index, (x, y) in enumerate(corners)]
    if sign == "face":
        made.append(sculpted(put(face_of("dead_skin"), (0, 0, 0), 0.46), 0.030, 260, (0, 0.52, -0.02), turned((90, 0, 0)), seed=seed + 11))
    else:
        for x, y, size in ((0, 0.52, 0.15), (-0.22, 0.86, 0.060), (0.22, 0.18, 0.060)):
            made.append(panel([(0, -size * 1.25), (size * 0.86, 0), (0, size * 1.25), (-size * 0.86, 0)], 0.032, sign, (x, y, 0), np.eye(3, dtype=np.float32), seed + 12))
    # Stood up, its sign to the right or to the left, then leant.
    side = 1 if lean > 0 else -1
    stand = np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32)
    return all_moved(made, at, turned((0, -lean, 0)) @ stand)


def house_of_cards() -> Prop:
    """A house of cards twice as tall as a man, each a skin in a frame of bones; not one of them is an ace."""
    parts, seed = [], 10
    signs = ("gore", "face", "charred", "gore", "charred", "face", "gore", "charred", "face", "gore", "face", "charred")
    index = 0
    for level, count in enumerate((3, 2, 1)):
        for place in range(count):
            x = (place - (count - 1) / 2) * 0.84
            for side in (-1, 1):
                seed += 20
                parts += card((x + side * 0.40, 0.0, level * 1.0 + 0.02), side * 21.5, seed, signs[index % len(signs)])
                index += 1
        if count > 1:
            wide = ((count - 1) * 0.84 + 0.34) / 2
            seed += 20
            parts += [beam((-wide, 0, level * 1.0 + 1.0), (wide, 0, level * 1.0 + 1.0), 0.66, 0.026, "dead_skin", seed, (0, 0, 1), cuts=1, rough=0.02), *[remains.bone((-wide, side * 0.33, level * 1.0 + 1.0), (wide, side * 0.33, level * 1.0 + 1.0), 0.026, seed + 2 + side) for side in (-1, 1)]]
    parts += [remains.skull((0.42, -0.20, 1.14), 0.22, (0, 0, 14), True, 200, seed=400), *remains.candle((-0.40, -0.18, 1.02), 0.10, 0.030, 401), *remains.candle((0.02, -0.20, 2.02), 0.08, 0.028, 403), remains.bone((-0.20, -0.33, 0.03), (0.16, -0.30, 0.03), 0.022, 405)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (-0.5, 0, 0.3), (0.4, 0.4, 0.35)),))


def war_drum() -> Prop:
    """A drum as tall as a man, a skin stretched over it that somebody is still in, two thigh bones for sticks."""
    middle = (0.0, 0.0, 1.25)
    parts = [beam((sx * 0.86, sy * 0.42, 0.0), (sx * 0.46, sy * 0.24, 0.94), 0.15, 0.14, "dark_wood", 10 + sx + 2 * sy, (0, sy, 0), cuts=1) for sx in (-1, 1) for sy in (-1, 1)] + [beam((side * 0.72, -0.42, 0.30), (side * 0.72, 0.42, 0.30), 0.11, 0.10, "wood", 16 + side, (side, 0, 0), cuts=0) for side in (-1, 1)]
    parts += all_moved(staves([(0.70, -0.46), (0.82, -0.18), (0.82, 0.18), (0.70, 0.46)], 18, 0.045, "red_boards", 20), middle, UPRIGHT) + [lathe([(0.0, -0.44), (0.70, -0.44)], "dead_skin", 18, middle, UPRIGHT, 40)]
    skin = [ball((0, 0, 0), (0.745, 0.075, 0.745), CLAY, "dead_skin"), *put(face_of("dead_skin"), (0.02, -0.03, 0.06), 0.62)]
    skin += [ball((side * 0.42, -0.050, 0.02), (0.085, 0.05, 0.10), CLAY, "dead_skin", melt=0.04) for side in (-1, 1)] + [limb([(side * (0.40 + index * 0.028), -0.055, 0.08), (side * (0.37 + index * 0.055), -0.062, 0.24 - abs(index - 1.4) * 0.03)], [0.022, 0.014], CLAY, "dead_skin", melt=0.025) for side in (-1, 1) for index in range(4)]
    parts += [sculpted(skin, 0.034, 1050, (0, -0.47, 1.25), seed=41)]
    parts += [band(0.755, (0, -0.42, 1.25), 0.11, 0.030, UPRIGHT, 18, 42).but(paint="old_gold"), band(0.755, (0, 0.42, 1.25), 0.11, 0.030, UPRIGHT, 18, 43).but(paint="old_gold")]
    for index in range(12):
        a, b = index * 30, index * 30 + 15
        parts += [remains.rope([round_the(middle, 0.79, a, 0.40), round_the(middle, 0.87, (a + b) / 2, 0.0), round_the(middle, 0.79, b, -0.40)], 0.016, 1, 44 + index, sides=4), remains.rope([round_the(middle, 0.79, b, -0.40), round_the(middle, 0.87, b + 7.5, 0.0), round_the(middle, 0.79, a + 30, 0.40)], 0.016, 1, 60 + index, sides=4)]
    parts += [remains.skull(round_the(middle, 0.80, a, 0.47), 0.20, (0, 0, 0), False, 150, "old_bone", 80 + index) for index, a in enumerate((-60, 60, 130, -130))] + [screaming((0, -0.44, 2.03), 0.20, (0, 0, 0), "old_gold", 86, 150, 0.6)]
    parts += [part for side in (-1, 1) for part in (remains.bone((side * 0.92, -0.50, 0.04), (side * 0.72, -0.52, 0.98), 0.050, 90 + side), remains.lashing((side * 0.75, -0.52, 0.86), (-side * 0.2, 0, 1), 0.062, 0.18, 94 + side))]
    return Prop(parts, 1024, mud=0.3, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (0.05, -0.52, 1.08), (0.24, 0.1, 0.40)),))


def beast_wagon() -> Prop:
    """A travelling cage on wheels with a gilded roof, its door open: room for a beast or a man."""
    parts = boards((-1.50, -0.80, 0.80), (3.0, 0, 0), (0, 1.6, 0), 9, 0.09, "dark_wood", 10, 0.02, 0.03) + [beam((-1.55, side * 0.80, 0.78), (1.55, side * 0.80, 0.78), 0.26, 0.10, "wood", 20 + side, (0, side, 0), cuts=2) for side in (-1, 1)] + [beam((side * 1.52, -0.80, 0.78), (side * 1.52, 0.80, 0.78), 0.26, 0.10, "wood", 23 + side, (side, 0, 0), cuts=0) for side in (-1, 1)]
    parts += [part for sx in (-1, 1) for sy in (-1, 1) for part in wheel((sx * 0.95, sy * 0.90, 0.52), 0.52, (0, 1, 0), 8, 0.09, 30 + 100 * (sx > 0) + 200 * (sy > 0), broken=(3,) if (sx, sy) == (1, -1) else ())] + [pole([(x, -0.90, 0.52), (x, 0.90, 0.52)], [0.055, 0.055], "iron", 6, seed=430) for x in (-0.95, 0.95)] + [beam((x, side * 0.66, 0.52), (x, side * 0.66, 0.74), 0.20, 0.12, "dark_wood", 432 + side, (0, side, 0), cuts=0) for x in (-0.95, 0.95) for side in (-1, 1)]
    # The bars, but for where the door was.
    line = [-1.40 + index * 0.311 for index in range(10)]
    parts += bars([(x, -0.74) for x in line if not 0.30 < x < 1.35] + [(x, 0.74) for x in line], 0.90, 2.64, 0.022, 440, (2, 9)) + bars([(side * 1.42, y) for side in (-1, 1) for y in (-0.37, 0.0, 0.37)], 0.90, 2.64, 0.022, 470, (1,))
    parts += [beam((sx * 1.43, sy * 0.75, 0.84), (sx * 1.43, sy * 0.75, 2.66), 0.16, 0.15, "red_boards", 480 + sx + 2 * sy, (0, sy, 0), cuts=1) for sx in (-1, 1) for sy in (-1, 1)] + [beam((-1.42, side * 0.75, 1.72), (1.42 if side > 0 else 0.30, side * 0.75, 1.72), 0.07, 0.035, "iron", 486 + side, (0, side, 0), cuts=0) for side in (-1, 1)]
    # The roof: a gilded cornice, red boards, a face at its front.
    parts += [beam((-1.62, side * 0.88, 2.68), (1.62, side * 0.88, 2.68), 0.20, 0.10, "old_gold", 490 + side, (0, side, 0), cuts=2) for side in (-1, 1)] + [beam((side * 1.58, -0.88, 2.68), (side * 1.58, 0.88, 2.68), 0.20, 0.10, "old_gold", 493 + side, (side, 0, 0), cuts=1) for side in (-1, 1)]
    for side in (-1, 1):
        slope = np.array((0, -side * 0.62, 0.40)) / np.hypot(0.62, 0.40)
        parts += [beam((-1.60 + 0.36 * row * 0.55, side * (0.92 - 0.62 * (row + 0.5) / 3), 2.76 + 0.38 * (row + 0.5) / 3), (1.60 - 0.36 * row * 0.55, side * (0.92 - 0.62 * (row + 0.5) / 3), 2.76 + 0.38 * (row + 0.5) / 3), 0.27, 0.045, "red_boards", 500 + row + 5 * side, tuple(np.cross((1, 0, 0), slope) * side * -1), cuts=2) for row in range(3)]
    parts += [beam((-1.26, 0, 3.12), (1.26, 0, 3.12), 0.66, 0.06, "red_boards", 512, (0, 0, 1), cuts=2)] + [panel([(-0.90, 0.0), (0.90, 0.0), (0.32, 0.40), (-0.32, 0.40)], 0.05, "red_boards", (side * 1.42, 0, 2.74), np.stack([(0, side, 0), (0, 0, 1), (side, 0, 0)], -1).astype(np.float32), 514 + side) for side in (-1, 1)]
    parts += [screaming((0, -0.95, 2.72), 0.50, (0, 0, 0), "old_gold", 520, 360, 0.9), *[screaming((side * 1.10, -0.94, 2.68), 0.28, (0, 0, 0), "old_gold", 522 + side, 200, 0.6) for side in (-1, 1)]]
    # The door hangs open.
    hinge, open_to = np.array((1.38, -0.80, 0.0)), np.array((0.42, -0.90, 0.0))
    parts += [pole([tuple(hinge + open_to * share + (0, 0, 0.92)), tuple(hinge + open_to * share + (0, 0, 2.52))], [0.021, 0.021], "iron", 4, seed=530 + index) for index, share in enumerate((0.04, 0.34, 0.66, 0.96))] + [beam(tuple(hinge + (0, 0, z)), tuple(hinge + open_to + (0, 0, z)), 0.075, 0.032, "iron", 536 + index, (0.9, 0.42, 0), cuts=0) for index, z in enumerate((0.96, 1.72, 2.48))]
    parts += all_moved(tufts([(1.0, 0.0), (0.62, 0.07), (0.25, 0.10)], 14, 540, "thatch"), (-0.45, 0.02, 0.85), np.diag((0.92, 0.62, 1.0)).astype(np.float32)) + [remains.skull((-0.98, 0.22, 0.98), 0.27, (-14, 0, -30), True, 260, seed=550), *remains.ribs((-0.60, 0.36, 0.98), 0.44, (-70, 0, 60), 5, 551), *bones([((-0.20, -0.30, 0.95), (0.22, -0.18, 0.95))], 0.028, 554), *remains.shackle((0.62, -0.10, 0.95), 0.080, 0.018, (0, 0, 20), 555), *remains.chain([(0.68, -0.02, 0.94), (0.95, 0.40, 0.94), (1.38, 0.66, 1.05)], 0.10, 556)]
    parts += [beam((-1.50, side * 0.24, 0.70), (-2.38, side * 0.10, 0.24), 0.11, 0.10, "dark_wood", 560 + side, (0, 0, 1), cuts=1) for side in (-1, 1)] + [beam((-2.34, -0.34, 0.25), (-2.34, 0.34, 0.25), 0.10, 0.09, "wood", 563, (0, 0, 1), cuts=0), *remains.parchment((-1.43, -0.83, 1.96), FRONT, 0.22, 0.34, 564)]
    return Prop(parts, 2048, mud=0.4, moss=0.1, shade_reach=0.45, stains=(Stain("blood", (-0.4, 0, 0.9), (0.7, 0.5, 0.10)), Stain("blood", (0.32, -0.8, 1.2), (0.15, 0.1, 0.4))))


def knife_board() -> Prop:
    """A knife thrower's board: the shape of the last one on it in blood and in knives, straps hanging open for the next."""
    middle = (0.0, 0.0, 1.40)
    parts = lid(middle, 1.12, 0.10, 7, UPRIGHT, "wood", 10, 22) + [band(1.15, middle, 0.16, 0.035, UPRIGHT, 22, 12), ring((0, -0.07, 1.40), 1.10, 0.040, (90, 0, 0), "red_cloth", 22, 13)]
    parts += [beam((side * 0.94, 0.54, 0.0), (side * 0.42, 0.10, 1.62), 0.16, 0.14, "dark_wood", 14 + side, (0, 1, 0), cuts=1) for side in (-1, 1)] + [beam((-1.06, 0.54, 0.08), (1.06, 0.54, 0.08), 0.22, 0.16, "dark_wood", 17, (0, 1, 0), cuts=1), beam((-0.8, 0.13, 1.40), (0.8, 0.13, 1.40), 0.18, 0.10, "dark_wood", 18, (0, 1, 0), cuts=0)]
    # Who stood here: what ran down the board round them.
    body = [((0.0, 0.62), 0.17, 0.20), ((0.0, 0.20), 0.27, 0.30), ((0.0, -0.10), 0.22, 0.22), ((-0.42, 0.40), 0.17, 0.09), ((0.42, 0.40), 0.17, 0.09), ((-0.17, -0.52), 0.11, 0.30), ((0.17, -0.52), 0.11, 0.30)]
    parts += [sculpted([ball((x, 0, z), (wide, 0.016, high), CLAY, "gore", melt=0.05 if index else 0.0) for index, ((x, z), wide, high) in enumerate(body)] + [limb([(side * 0.30, 0, 0.40), (side * 0.62, 0, 0.56)], [(0.085, 0.016), (0.06, 0.014)], CLAY, "gore", melt=0.05) for side in (-1, 1)], 0.032, 420, (0, -0.052, 1.40), seed=20)]
    for index, (x, z, size) in enumerate(((-0.30, 2.16, 1.0), (0.32, 2.12, 1.1), (-0.48, 1.42, 1.0), (0.47, 1.50, 1.0), (0.0, 0.70, 1.1), (-0.52, 0.86, 0.95), (0.55, 1.02, 0.95), (0.12, 1.66, 1.15), (-0.74, 1.66, 0.9))):
        aim = np.array((0.06 * ((index % 3) - 1), 1.0, 0.05 * ((index % 2) * 2 - 1)))
        aim /= np.linalg.norm(aim)
        point = np.array((x, -0.04, z))
        grip = point - aim * 0.27 * size
        parts += [panel([(-0.030, 0.0), (0.030, 0.0), (0.024, 0.20 * size), (0.0, 0.27 * size), (-0.030, 0.20 * size)], 0.012, "iron", tuple(grip), along(aim, (0.2, 0, 1))[:, [1, 0, 2]] * (1, 1, -1), 30 + index), pole([tuple(grip + aim * 0.01), tuple(grip - aim * 0.20)], [0.022, 0.026], "horn" if index % 2 else "dark_wood", 6, seed=40 + index), beam(tuple(grip - np.array((0.05, 0, 0))), tuple(grip + np.array((0.05, 0, 0))), 0.022, 0.022, "iron", 50 + index, cuts=0)]
    parts += [part for index, (x, z) in enumerate(((-0.80, 2.02), (0.80, 2.02), (-0.32, 0.60), (0.32, 0.60))) for part in (remains.nail((x, -0.06, z), FRONT, 0.030, 60 + index), pole([(x - 0.02, -0.07, z), (x - 0.11, -0.14, z - 0.05), (x - 0.10, -0.10, z - 0.22)], [0.020, 0.024, 0.018], "strap", 4, seed=64 + index), pole([(x + 0.02, -0.07, z), (x + 0.10, -0.12, z - 0.07), (x + 0.07, -0.10, z - 0.18)], [0.020, 0.024, 0.018], "strap", 4, seed=70 + index))]
    parts += [*remains.claw((0.70, -0.09, 1.96), 0.20, (10, 0, 12), 0.5, 81, "dead_skin", 1.4), remains.skull((-0.82, 0.42, 0.29), 0.25, (0, 0, -14), True, 220, seed=84), *remains.candle((0.80, 0.50, 0.16), 0.14, 0.038, 85)]
    return Prop(parts, 1024, mud=0.25, moss=0.05, shade_reach=0.3, stains=(Stain("blood", (0, -0.1, 0.7), (0.4, 0.1, 0.35)), Stain("blood", (0.72, -0.1, 1.75), (0.12, 0.1, 0.3))))


def dragon_head() -> list:
    """The swing's figurehead, looking right: open jaws, horns laid back."""
    red = "red_boards"
    return [
        limb([(0.90, 0, 1.36), (1.16, 0, 1.56), (1.20, 0, 1.92), (1.32, 0, 2.18)], [0.17, 0.165, 0.150, 0.155], CLAY, red),
        ball((1.42, 0, 2.20), (0.21, 0.165, 0.155), CLAY, red, melt=0.05),
        limb([(1.48, 0, 2.23), (1.66, 0, 2.22), (1.82, 0, 2.20)], [0.125, 0.095, 0.062], CLAY, red, melt=0.05),
        limb([(1.42, 0, 2.08), (1.58, 0, 1.98), (1.74, 0, 1.97)], [0.105, 0.072, 0.045], CLAY, red, melt=0.03),
        limb([(1.50, 0, 2.10), (1.66, 0, 2.09), (1.86, 0, 2.08)], [0.045, 0.050, 0.055], CLAY, "gore", cut=True, lined=True),
        *[ball((1.44, side * 0.135, 2.27), (0.045, 0.030, 0.035), CLAY, "ember", melt=0.005) for side in (-1, 1)],
        *[ball((1.80, side * 0.042, 2.245), (0.028, 0.020, 0.024), CLAY, "hollow", cut=True, lined=True) for side in (-1, 1)],
        *[limb([(1.36, side * 0.10, 2.30), (1.40, side * 0.17, 2.35), (1.52, side * 0.13, 2.34)], [0.035, 0.040, 0.025], CLAY, red, melt=0.03) for side in (-1, 1)],
    ]


def swing_boat() -> Prop:
    """A swing in the shape of a dragon in its frame, spikes under it where the ground should be."""
    parts = [beam((sx * 1.72, sy * 0.96, 0.0), (sx * 1.24, sy * 0.05, 3.22), 0.20, 0.19, "dark_wood", 10 + sx + 2 * sy, (sx, 0, 0), cuts=3) for sx in (-1, 1) for sy in (-1, 1)] + [beam((sx * 1.62, -0.62, 1.10), (sx * 1.62, 0.62, 1.10), 0.15, 0.12, "wood", 16 + sx, (sx, 0, 0), cuts=1) for sx in (-1, 1)] + [beam((-1.50, 0, 3.20), (1.50, 0, 3.20), 0.26, 0.26, "dark_wood", 19, cuts=3)] + [remains.lashing((sx * 1.24, 0, 3.10), (0, 0, 1), 0.21, 0.16, 20 + sx) for sx in (-1, 1)]
    parts += [part for index, (x, y) in enumerate((x, y) for x in (-0.62, 0.62) for y in (-0.44, 0.44)) for part in (pole([(x * 1.02, y * 0.35, 3.10), (x * 1.22, y, 1.50)], [0.022, 0.022], "iron", 5, seed=24 + index), ring((x * 1.02, y * 0.30, 3.12), 0.075, 0.018, (0, 90, 0), seed=30 + index))]
    stations = [(-1.12, 0.10, 1.34, 1.70), (-0.84, 0.32, 1.06, 1.54), (-0.42, 0.46, 0.92, 1.45), (0.10, 0.49, 0.90, 1.44), (0.60, 0.40, 0.96, 1.48), (0.98, 0.18, 1.16, 1.60)]
    parts += hull(stations, 5, "red_boards", 40, 0.040, full=0.66) + gunwale(stations, 0.040, "old_gold", 60) + [beam((x, -0.40, 1.34), (x, 0.40, 1.34), 0.26, 0.05, "wood", 66 + index, (0, 0, 1), cuts=0) for index, x in enumerate((-0.48, 0.44))]
    parts += [sculpted(dragon_head(), 0.036, 1000, seed=70)] + [pole([(1.34, side * 0.09, 2.30), (1.16, side * 0.15, 2.46), (0.92, side * 0.17, 2.50)], [0.046, 0.034, 0.005], "goat_horn", 6, 2, 72 + side) for side in (-1, 1)]
    teeth = [((x, side * y, 2.135), (x + 0.01, side * y, 2.05)) for side in (-1, 1) for x, y in ((1.60, 0.070), (1.70, 0.058), (1.80, 0.038))] + [((x, side * y, 2.02), (x + 0.01, side * y, 2.11)) for side in (-1, 1) for x, y in ((1.56, 0.050), (1.70, 0.036))]
    parts += spikes(teeth, 0.016, 76, "bone") + spikes([((1.16 + 0.02 * index, 0, 1.62 + index * 0.17), (0.98 + 0.03 * index, 0, 1.72 + index * 0.17)) for index in range(4)], 0.040, 90, "goat_horn") + [pole([(-1.00, 0, 1.46), (-1.32, 0, 1.62), (-1.46, 0, 1.94), (-1.62, 0, 2.20)], [0.12, 0.085, 0.055, 0.008], "red_boards", 7, 2, 96), panel([(-0.10, 0.0), (0.10, 0.0), (0.0, 0.26)], 0.03, "red_boards", (-1.56, 0, 2.02), turned((0, -30, 0)) @ facing(FRONT), 97)]
    # What it swings over.
    parts += [beam((-1.10, y, 0.045), (1.10, y, 0.045), 0.36, 0.09, "dark_wood", 100 + index, (0, 0, 1), cuts=1) for index, y in enumerate((-0.38, 0.0, 0.38))] + spikes([((-0.92 + index * 0.46, y, 0.06), (-0.92 + index * 0.46 + 0.02 * (-1) ** index, y, 0.60 + 0.06 * ((index * 7) % 3))) for index in range(5) for y in (-0.36, 0.02, 0.38)], 0.036, 104) + [remains.skull((0.0, -0.36, 0.60), 0.26, (0, 0, 12), True, 240, seed=130), *remains.ribs((-0.46, 0.02, 0.40), 0.42, (-80, 0, 30), 5, 131), *remains.claw((0.48, -0.34, 0.36), 0.20, (60, 0, 0), 0.6, 134)]
    parts += [remains.rag(((0.92, -0.14, 3.06), (1.12, -0.14, 3.06)), 0.60, "red_cloth", 140, 4, 5, 0.02, ragged=0.7)]
    return Prop(parts, 1024, mud=0.35, moss=0.05, shade_reach=0.4, stains=(Stain("blood", (0, 0, 0.35), (0.9, 0.5, 0.35)), Stain("blood", (0.1, -0.45, 1.2), (0.3, 0.15, 0.3))))


SHAPES = {
    "grim_beast_wagon": beast_wagon,
    "grim_bone_dice": bone_dice,
    "grim_house_of_cards": house_of_cards,
    "grim_knife_board": knife_board,
    "grim_swing_boat": swing_boat,
    "grim_war_drum": war_drum,
    "grim_wheel_of_fate": wheel_of_fate,
}
