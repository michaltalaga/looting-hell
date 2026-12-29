"""What is left of the saints and can be carried out of Hell: each relic in the vessel that some cathedral kept it in, alone, as the camp shows what a band keeps, and larger than life on a cushion, as it is borne in both arms and stands in its window."""
from collections.abc import Callable

import numpy as np

import remains
from forms import ball, limb, slab
from infernal.bits import CLAY, hand, mound, ring, rubble
from part import Part, Prop, all_moved, larger, lathe, moved, pole, sheet, turned
from sculpted import sculpted
from timber import beam


def toe_reliquary() -> Prop:
    """A toe under a crown of gilt, on a foot of its own, as cathedrals keep them."""
    parts = [
        lathe([(0.075, 0.0), (0.07, 0.015), (0.03, 0.03), (0.018, 0.055), (0.03, 0.075), (0.055, 0.09), (0.058, 0.105), (0.0, 0.105)], "gilt", 10, seed=1),
        lathe([(0.026, 0.10), (0.029, 0.13), (0.023, 0.155), (0.027, 0.18), (0.024, 0.20), (0.0, 0.212)], "bone", 8, seed=2),
        lathe([(0.050, 0.225), (0.052, 0.24), (0.030, 0.27), (0.012, 0.295), (0.016, 0.31), (0.0, 0.33)], "gilt", 10, seed=3),
    ]
    parts += [pole([(0.048 * np.cos(angle), 0.048 * np.sin(angle), 0.10), (0.048 * np.cos(angle), 0.048 * np.sin(angle), 0.23)], [0.006, 0.006], "gilt", 4, seed=4 + index) for index, angle in enumerate(np.linspace(0, 2 * np.pi, 5)[:-1] + 0.4)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def arm_reliquary() -> Prop:
    """An arm of silver with a gilt hand held up, as saints' arm bones are kept, the bone itself behind a little window in its sleeve."""
    parts = [
        lathe([(0.084, 0.0), (0.084, 0.018), (0.070, 0.026), (0.068, 0.042), (0.056, 0.050), (0.0, 0.050)], "gilt", 8, seed=1, smooth_skin=False),
        lathe([(0.050, 0.048), (0.053, 0.10), (0.050, 0.17), (0.045, 0.235)], "church_silver", 12, seed=2),
        lathe([(0.043, 0.230), (0.053, 0.236), (0.055, 0.252), (0.043, 0.258), (0.0, 0.258)], "gilt", 12, seed=3),
        *[ring((0, 0, high), radius, 0.005, paint="gilt", sides=14, seed=4 + index) for index, (high, radius) in enumerate(((0.064, 0.053), (0.216, 0.048)))],
        beam((0, -0.047, 0.084), (0, -0.046, 0.198), 0.044, 0.012, "pit", 6, cuts=0, bend=0, rough=0),
        remains.bone((0.004, -0.055, 0.090), (-0.004, -0.054, 0.192), 0.0085, 7),
    ]
    parts += [pole([(side * 0.024, -0.055, 0.080), (side * 0.024, -0.054, 0.202)], [0.005, 0.005], "gilt", 5, seed=8 + side) for side in (-1, 1)]
    parts += [pole([(-0.026, -0.054, high), (0.026, -0.054, high)], [0.005, 0.005], "gilt", 5, seed=11 + index) for index, high in enumerate((0.080, 0.202))]
    parts.append(sculpted([limb([(0, 0, 0.60), (0, 0, 0.72)], [0.072, 0.058], CLAY, "gilt"), *hand("gilt", 0.35)], 0.020, 460, (0, 0, -0.030), None, 0.46, 13))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def feather_reliquary() -> Prop:
    """The feather that an angel lost at the Annunciation, and that a parrot might know again, stood in a gilt foot."""
    long, wide, foot = 0.31, 0.050, 0.085
    up, across = np.linspace(0, 1, 13), np.linspace(-1, 1, 5)
    # Narrow at its quill, widest past its middle, round at its tip, and split where it has been handled.
    half = wide * np.interp(up, (0, 0.10, 0.30, 0.65, 0.88, 1.0), (0.10, 0.30, 0.80, 1.0, 0.72, 0.12))
    half[[5, 9]] *= 0.80
    lean = np.stack([0.075 * up**2.2, 0.030 * np.sin(np.pi * up), long * up], -1)
    surface = np.array([[middle + (side * out, -0.012 * abs(side) * out / wide, 0.35 * abs(side) * out) for side in across] for middle, out in zip(lean, half)], np.float32) + np.array((0, 0, foot - 0.01), np.float32)
    flat = np.array([[(side * out, long * high, 0.0) for side in across] for high, out in zip(up, half)], np.float32)
    parts: list[Part] = [sheet(surface, flat, "parrot_feather", seed=1).but(half=(wide, long, 1.0))]
    parts.append(pole([tuple(point + (0, -0.002, foot - 0.01)) for point in lean[::3]], [0.0045, 0.004, 0.0035, 0.0025, 0.001], "bone", 5, seed=2))
    parts.append(lathe([(0.062, 0.0), (0.060, 0.012), (0.026, 0.026), (0.014, 0.044), (0.024, 0.056), (0.014, 0.068), (0.022, 0.084), (0.018, 0.092), (0.0, 0.088)], "gilt", 10, seed=3))
    parts += [lathe([(0.007, 0.0), (0.005, 0.004), (0.0, 0.006)], "blood_glass", 6, (0.022 * np.cos(turn), 0.022 * np.sin(turn), 0.056), turned((90, 0, np.degrees(turn) + 90)), seed=4 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 5)[:-1] - np.pi / 2)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def coals_reliquary() -> Prop:
    """The coals a saint was roasted on, which never went out, in a gilt dish under a little gridiron like his."""
    wide, deep, high, bar = 0.25, 0.20, 0.090, 0.0065
    places = [(out * np.cos(turn), out * np.sin(turn), 0.066, 0.030) for out, count, first in ((0.0, 1, 0.0), (0.050, 5, 0.3), (0.100, 10, 0.1)) for turn in np.linspace(0, 2 * np.pi, count, endpoint=False) + first]
    parts: list[Part] = [
        lathe([(0.085, 0.022), (0.140, 0.040), (0.150, 0.058), (0.138, 0.056), (0.0, 0.044)], "gilt", 12, seed=1),
        *[lathe([(0.016, 0.0), (0.012, 0.018), (0.016, 0.034), (0.0, 0.036)], "gilt", 6, (0.095 * np.cos(turn), 0.095 * np.sin(turn), 0), seed=2 + index) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 4)[:-1] + 0.5)],
        mound((0, 0, 0.046), 0.128, 0.016, "hot_coal", 5, rough=0.0),
        *rubble(places[::2], 30, "hot_coal"),
        *rubble(places[1::2], 50, "charred"),
    ]
    parts += [pole([(x * wide, -deep / 2, high), (x * wide, deep / 2, high)], [bar, bar], "iron", 5, seed=6 + index) for index, x in enumerate(np.linspace(-0.5, 0.5, 6))]
    parts += [pole([(-wide / 2 - 0.008, side * deep / 2, high), (wide / 2 + 0.008, side * deep / 2, high)], [bar * 1.2, bar * 1.2], "iron", 5, seed=14 + side) for side in (-1, 1)]
    parts += [pole([(x * wide / 2, y * deep / 2, high), (x * wide * 0.52, y * deep * 0.54, 0.0)], [bar, bar], "iron", 5, seed=17 + index) for index, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    parts += [pole([(wide / 2, 0, high), (wide / 2 + 0.10, 0, high + 0.012)], [bar * 1.2, bar], "iron", 5, seed=22), moved(ring((0, 0, 0), 0.018, 0.005, paint="iron", sides=9, seed=23), (wide / 2 + 0.118, 0, high + 0.014))]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def gilt_foot(high: float, wide: float, seed: int) -> Part:
    """The foot a relic stands on, a knot halfway up its stem and a plate this wide on top."""
    return lathe([(0.070, 0.0), (0.068, 0.012), (0.034, 0.024), (0.017, high * 0.42), (0.029, high * 0.55), (0.017, high * 0.68), (wide, high - 0.012), (wide * 1.05, high), (0.0, high)], "gilt", 10, seed=seed)


def arrow_reliquary() -> Prop:
    """The arrow that missed a saint, upright and whole as arrows that hit nothing are, in a gilt cage with a crown for a lid."""
    foot, lid, cage = 0.080, 0.335, 0.045
    parts: list[Part] = [
        gilt_foot(foot, cage + 0.004, 1),
        lathe([(cage + 0.006, lid), (cage + 0.008, lid + 0.010), (0.028, lid + 0.026), (0.010, lid + 0.040), (0.013, lid + 0.050), (0.0, lid + 0.060)], "gilt", 10, seed=2),
        pole([(0, 0, foot), (0, 0, lid - 0.066)], [0.0078, 0.0078], "horn", 6, seed=4),
        lathe([(0.0088, lid - 0.084), (0.0098, lid - 0.070), (0.0, lid - 0.064)], "iron", 6, seed=5),
        beam((0, 0, lid - 0.072), (0, 0, lid - 0.012), 0.044, 0.010, "church_silver", 6, cuts=0, bend=0, rough=0, ends=("sawn", "sharp")),
    ]
    # One post behind it and one at each side, so that nothing stands before it.
    parts += [pole([(cage * np.cos(turn), cage * np.sin(turn), foot - 0.004), (cage * np.cos(turn), cage * np.sin(turn), lid + 0.004)], [0.0050, 0.0050], "gilt", 5, seed=7 + index) for index, turn in enumerate(np.radians((90, 200, 340)))]
    parts += [vane(np.radians(turn), foot + 0.008, 12 + index) for index, turn in enumerate((-160, -20, 90))]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.05)


def vane(turn: float, low: float, seed: int) -> Part:
    """One of the three feathers at an arrow's foot, slanting up to its shaft."""
    long, wide = 0.105, 0.031
    up = np.linspace(0, 1, 5)
    out = wide * np.interp(up, (0, 0.25, 0.75, 1.0), (0.45, 1.0, 0.80, 0.10))
    away = np.array((np.cos(turn), np.sin(turn), 0), np.float32)
    surface = np.array([[away * (0.004 + side * far) + (0, 0, low + long * high + 0.012 * side) for side in (0.0, 0.5, 1.0)] for high, far in zip(up, out)], np.float32)
    flat = np.array([[(side * far, long * high, 0.0) for side in (0.0, 0.5, 1.0)] for high, far in zip(up, out)], np.float32)
    return sheet(surface, flat, "bandage", seed=seed)


def bell_reliquary() -> Prop:
    """The bell off the neck of a saint's pig, its snout cast on the front, hung under a gilt arch."""
    foot, out, spring = 0.075, 0.070, 0.225
    bow = [(out * np.cos(turn), 0.0, spring + 0.085 * np.sin(turn)) for turn in np.linspace(0, np.pi, 9)]
    parts: list[Part] = [
        gilt_foot(foot, out + 0.014, 1),
        pole([(out, 0, foot - 0.004), *bow, (-out, 0, foot - 0.004)], [0.0085] * 11, "gilt", 6, seed=2),
        lathe([(0.007, 0.0), (0.014, 0.010), (0.006, 0.022), (0.010, 0.032), (0.0, 0.040)], "gilt", 7, (0, 0, spring + 0.088), seed=3),
        lathe([(0.0, 0.142), (0.050, 0.126), (0.056, 0.124), (0.055, 0.134), (0.043, 0.152), (0.036, 0.186), (0.031, 0.208), (0.017, 0.222), (0.0, 0.225)], "bronze", 14, seed=4),
        ring((0, 0, 0.202), 0.0335, 0.0030, paint="bronze", sides=14, seed=5),
        lathe([(0.0, 0.100), (0.011, 0.105), (0.012, 0.115), (0.006, 0.124), (0.005, 0.142)], "iron", 7, seed=6),
        moved(ring((0, 0, 0), 0.0135, 0.0040, paint="iron", sides=9, seed=7), (0, 0, 0.237), turned((90, 0, 0))),
        moved(ring((0, 0, 0), 0.0125, 0.0036, paint="iron", sides=9, seed=8), (0, 0, 0.257), turned((90, 0, 90))),
        moved(ring((0, 0, 0), 0.0215, 0.0036, paint="iron", sides=10, seed=9), (0, 0, 0.288), turned((90, 0, 0))),
    ]
    front = turned((90 - 10, 0, 0))
    parts.append(lathe([(0.017, -0.006), (0.0165, 0.010), (0.0, 0.010)], "bronze", 9, (0, -0.0385, 0.168), front, seed=10))
    parts += [lathe([(0.0048, 0.0), (0.0, 0.0012)], "pit", 5, (side * 0.0070, -0.0494, 0.1700), front, seed=11 + side) for side in (-1, 1)]
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def candle_reliquary() -> Prop:
    """The stump of a candle that the devil blew out every night and that lit again each time, in a dish full of what ran off it."""
    dish, wick = 0.100, 0.232
    parts: list[Part] = [
        gilt_foot(dish - 0.020, 0.030, 1),
        lathe([(0.022, dish - 0.024), (0.066, dish - 0.012), (0.094, dish + 0.012), (0.098, dish + 0.018), (0.090, dish + 0.016), (0.060, dish - 0.002), (0.0, dish - 0.002)], "gilt", 14, seed=2),
        mound((0, 0, dish - 0.002), 0.072, 0.016, "wax", 3, rough=0.16, sides=13),
        lathe([(0.041, dish), (0.036, dish + 0.040), (0.037, dish + 0.080), (0.039, wick - 0.030), (0.033, wick - 0.022), (0.0, wick - 0.030)], "wax", 11, seed=4, rough=0.05),
        pole([(0, 0, wick - 0.034), (0.002, 0, wick - 0.008)], [0.0030, 0.0022], "charred", 5, seed=5),
        pole([(0.002, 0, wick - 0.012), (0.003, 0, wick + 0.004), (-0.001, 0, wick + 0.022), (0.002, 0, wick + 0.046)], [0.005, 0.0115, 0.0075, 0.0006], "flame", 6, 1, 6, 0.05),
    ]
    # What ran down its side, and one drop past the dish's edge.
    for index, (turn, low) in enumerate(((-105, 0.018), (-60, 0.048), (-20, 0.012), (70, 0.030), (160, 0.022), (215, 0.056))):
        x, y = np.cos(np.radians(turn)), np.sin(np.radians(turn))
        parts.append(pole([(0.036 * x, 0.036 * y, wick - 0.026), (0.040 * x, 0.040 * y, wick - 0.036), (0.040 * x, 0.040 * y, dish + low + 0.010), (0.041 * x, 0.041 * y, dish + low)], [0.005, 0.0065, 0.0055, 0.0085], "wax", 5, seed=7 + index))
    parts.append(pole([(-0.062, -0.030, dish + 0.010), (-0.086, -0.044, dish + 0.022), (-0.092, -0.047, dish + 0.004), (-0.090, -0.046, dish - 0.030)], [0.012, 0.010, 0.007, 0.009], "wax", 6, 1, 14))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def tongs_reliquary() -> Prop:
    """The smith's tongs a saint took the devil by the nose with, their jaws up, bound shut with a gilt band."""
    foot, pivot = 0.085, 0.235
    parts: list[Part] = [gilt_foot(foot, 0.040, 1)]
    for side in (-1, 1):
        # Each arm runs from its handle through the rivet to the jaw on the other side.
        parts.append(pole([(side * 0.020, side * 0.004, foot - 0.006), (side * 0.024, side * 0.004, foot + 0.060), (side * 0.012, side * 0.005, pivot - 0.030), (-side * 0.004, side * 0.005, pivot)], [0.0095, 0.0090, 0.0095, 0.0125], "iron", 6, 1, 2 + side))
        parts.append(pole([(-side * 0.004, side * 0.005, pivot), (-side * 0.034, side * 0.002, pivot + 0.034), (-side * 0.040, 0, pivot + 0.064), (-side * 0.026, 0, pivot + 0.096), (-side * 0.0085, 0, pivot + 0.112)], [0.0125, 0.0115, 0.0110, 0.0105, 0.0085], "iron", 6, 1, 5 + side))
    parts.append(lathe([(0.0125, -0.019), (0.0125, 0.017), (0.006, 0.022), (0.0, 0.022)], "iron", 8, (0, 0, pivot), turned((90, 0, 0)), seed=8))
    parts.append(lathe([(0.030, 0.0), (0.036, 0.004), (0.036, 0.020), (0.030, 0.024)], "gilt", 12, (0, 0, foot + 0.050), seed=9))
    parts.append(lathe([(0.0085, 0.0), (0.006, 0.006), (0.0, 0.008)], "blood_glass", 7, (0, -0.036, foot + 0.062), turned((90, 0, 0)), seed=10))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


HALF_WIDE, HALF_DEEP, THICK = 0.29, 0.165, 0.105
"""Half the width and half the depth of the cushion, and how thick it is where nothing presses it, in metres: with its tassels it is as wide as the hands of whoever bears it are apart (`pipeline/handling/loot.py`)."""
SUNK = 0.022
"""How far a relic presses into it, in metres."""


def cushion() -> list[Part]:
    """A cushion of red velvet off some altar, its corners drawn out, a gilt cord round its seam and a tassel at each corner."""
    middle = THICK / 2
    corners = [(x, y) for x in (-1, 1) for y in (-1, 1)]
    pillow = sculpted(
        [
            slab((0, 0, middle), (HALF_WIDE - 0.035, HALF_DEEP - 0.030, THICK * 0.36), CLAY, "red_cloth", rounding=0.030),
            ball((0, 0, middle), (HALF_WIDE * 0.92, HALF_DEEP * 0.92, THICK * 0.50), CLAY, "red_cloth", melt=0.03),
            *(ball((x * (HALF_WIDE - 0.045), y * (HALF_DEEP - 0.040), middle), (0.050, 0.044, 0.026), CLAY, "red_cloth", melt=0.03) for x, y in corners),
            ball((0, 0, THICK + 0.055), (0.17, 0.12, 0.075), CLAY, "red_cloth", melt=0.02, cut=True),
        ],
        0.010,
        520,
        seed=61,
    )
    # Its sides run in a little between the corners that are drawn out.
    seam = [(x * (HALF_WIDE - 0.012 - 0.018 * (y == 0)), y * (HALF_DEEP - 0.008 - 0.006 * (x == 0)), middle) for x, y in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1))]
    cord = pole(seam, [0.009] * len(seam), "gilt", 5, seed=62, ends=(False, False))
    tassels = [part for index, (x, y) in enumerate(corners) for part in tassel((x * (HALF_WIDE - 0.004), y * (HALF_DEEP - 0.006), middle), 63 + 2 * index)]
    return [pillow, cord, *tassels]


def tassel(at: tuple[float, float, float], seed: int) -> list[Part]:
    """A knot of gilt thread and what hangs from it, down past the cushion's side."""
    return [lathe([(0.0, 0.016), (0.014, 0.008), (0.014, -0.006), (0.009, -0.014), (0.021, -0.050), (0.0, -0.050)], "gilt", 7, at, seed=seed)]


def on_cushion(relic: Callable[[], Prop], times: float) -> Callable[[], Prop]:
    """The same relic so many times as large, on a cushion."""

    def made() -> Prop:
        return Prop([*cushion(), *all_moved([larger(part, times) for part in relic().parts], (0, 0, THICK - SUNK))], 512, mud=0.0, moss=0.0, shade_reach=0.10)

    return made


toe_on_cushion = on_cushion(toe_reliquary, 1.9)
arm_on_cushion = on_cushion(arm_reliquary, 1.42)
feather_on_cushion = on_cushion(feather_reliquary, 1.6)
coals_on_cushion = on_cushion(coals_reliquary, 1.05)
arrow_on_cushion = on_cushion(arrow_reliquary, 1.55)
bell_on_cushion = on_cushion(bell_reliquary, 1.6)
candle_on_cushion = on_cushion(candle_reliquary, 1.75)
tongs_on_cushion = on_cushion(tongs_reliquary, 1.65)
