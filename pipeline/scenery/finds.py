"""What people in Hell keep in their houses and a band carries off: small things for a backpack, which is here too, and large ones that take both arms, as wide as the hands of whoever carries them are apart (`pipeline/handling/loot.py`). All are a little larger than life, or nobody would see them on a battlefield."""
import numpy as np

from forms import ball, slab
from goods import ball_of_glass
from part import Part, Prop, all_moved, lathe, pole, turned
from remains import nail
from sculpted import sculpted
from things import CLAY
from timber import beam, boards

FRONT = (0, -1, 0)
LEANS = 11
"""How far back a painting leans on its strut, in degrees."""


def painting() -> Prop:
    """A painting in a gilt frame, standing on its own as on an easel: a burning town, and the mouth of Hell before it."""
    wide, high, rim, thick = 0.62, 0.80, 0.080, 0.045
    canvas = beam((0, 0, rim * 0.7), (0, 0, high - rim * 0.7), wide - 1.4 * rim, 0.014, "burning_town", 1, FRONT, cuts=0, bend=0, rough=0).but(fineness=2.2)
    back = boards((-wide / 2 + rim / 2, 0.016, rim / 2), (wide - rim, 0, 0), (0, 0, high - rim), 3, 0.012, "wood", 2, 0.0, 0.03)
    frame = [
        *(beam((-wide / 2, 0, z), (wide / 2, 0, z), rim, thick, "gilt", 5 + index, FRONT, cuts=0, bend=0, rough=0.02) for index, z in enumerate((rim / 2, high - rim / 2))),
        *(beam((x, 0, rim / 2), (x, 0, high - rim / 2), rim, thick * 0.92, "gilt", 8 + index, FRONT, cuts=0, bend=0, rough=0.02) for index, x in enumerate((rim / 2 - wide / 2, wide / 2 - rim / 2))),
        *(beam((-wide / 2 + rim, -thick / 2 - 0.004, z), (wide / 2 - rim, -thick / 2 - 0.004, z), 0.016, 0.014, "bronze", 11 + index, FRONT, cuts=0, bend=0, rough=0) for index, z in enumerate((rim * 0.92, high - rim * 0.92))),
        *(beam((x, -thick / 2 - 0.004, rim * 0.92), (x, -thick / 2 - 0.004, high - rim * 0.92), 0.016, 0.014, "bronze", 14 + index, FRONT, cuts=0, bend=0, rough=0) for index, x in enumerate((rim * 0.92 - wide / 2, wide / 2 - rim * 0.92))),
    ]
    knobs = [lathe([(0.040, 0.0), (0.034, 0.014), (0.0, 0.024)], "gilt", 8, (x * (wide - rim) / 2, -thick / 2, rim / 2 + (z + 1) / 2 * (high - rim)), turned((90, 0, 0)), 20 + index) for index, (x, z) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    leaning = all_moved([canvas, *back, *frame, *knobs], (0, 0, 0.008), turned((-LEANS, 0, 0)))
    top = np.array((0, np.sin(np.radians(LEANS)) * high * 0.72 + 0.03, np.cos(np.radians(LEANS)) * high * 0.72), np.float32)
    strut = beam(tuple(top), (0, 0.27, 0.0), 0.045, 0.022, "dark_wood", 30, (0, 1, 0.3), cuts=0, bend=0)
    return Prop([*leaning, strut], 512, mud=0.02, moss=0.0, shade_reach=0.12)


def chalice() -> Prop:
    """A silver chalice with red stones round its cup, tarnished, and what is dried on in it isn't wine."""
    outside = [(0.090, 0.0), (0.092, 0.012), (0.070, 0.026), (0.030, 0.045), (0.020, 0.075), (0.021, 0.095), (0.040, 0.112), (0.040, 0.128), (0.021, 0.145), (0.022, 0.160), (0.060, 0.185), (0.088, 0.225), (0.098, 0.280), (0.104, 0.330)]
    parts: list[Part] = [lathe(outside, "church_silver", 14, seed=1), lathe([(0.104, 0.330), (0.095, 0.329), (0.088, 0.285), (0.0, 0.270)], "gore", 14, seed=2)]
    parts.append(lathe([(0.1015, 0.292), (0.108, 0.297), (0.108, 0.310), (0.1045, 0.315)], "gilt", 14, seed=3))
    for index, angle in enumerate(np.linspace(0, 2 * np.pi, 7)[:-1]):
        stone = ball_of_glass((0, -0.089, 0.0), 10 + index)
        parts += all_moved([stone], (0, 0, 0.242), turned((0, 0, float(np.degrees(angle)))))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def candlestick() -> Prop:
    """A heavy brass candlestick with a stump of tallow in it, run down its side."""
    stem = [(0.105, 0.0), (0.108, 0.014), (0.080, 0.030), (0.036, 0.050), (0.022, 0.085), (0.038, 0.110), (0.038, 0.124), (0.020, 0.145), (0.018, 0.215), (0.034, 0.235), (0.034, 0.250), (0.022, 0.268), (0.078, 0.288), (0.084, 0.300), (0.036, 0.300), (0.0, 0.300)]
    parts: list[Part] = [lathe(stem, "brass", 12, seed=1), lathe([(0.030, 0.295), (0.027, 0.385), (0.020, 0.398), (0.0, 0.392)], "wax", 9, seed=2, rough=0.10)]
    parts += [pole([(x, y, 0.385), (x * 1.25, y * 1.25, 0.335), (x * 1.5, y * 1.5, 0.302)], [0.007, 0.010, 0.012], "wax", 5, seed=4 + index) for index, (x, y) in enumerate(((0.025, -0.010), (-0.014, -0.024), (-0.020, 0.018)))]
    parts.append(pole([(0, 0, 0.385), (0.004, 0, 0.418)], [0.005, 0.004], "charred", 4, seed=9))
    return Prop(parts, 256, mud=0.0, moss=0.0, shade_reach=0.08)


def backpack() -> Prop:
    """What small finds are carried in: a stuffed sack under a leather flap with two buckled straps, a rolled blanket tied on its top. Its front looks away from whoever wears it, and it is narrow enough for their arms to swing past it."""
    bag = sculpted(
        [
            slab((0, 0.010, 0.185), (0.150, 0.080, 0.175), CLAY, "sacking", rounding=0.07),
            ball((0.010, -0.040, 0.125), (0.150, 0.095, 0.115), CLAY, "sacking", melt=0.05),
            *(ball((side * 0.148, 0.0, 0.110), (0.042, 0.062, 0.085), CLAY, "sacking", melt=0.015) for side in (-1, 1)),
            slab((0, -0.004, 0.325), (0.160, 0.104, 0.055), CLAY, "hide", rounding=0.045, melt=0.006),
            slab((0, -0.104, 0.262), (0.146, 0.018, 0.085), CLAY, "hide", turned((-7, 0, 0)), rounding=0.016, melt=0.012),
        ],
        0.011,
        620,
        seed=1,
    )
    straps = [part for side in (-1, 1) for part in buckled(side * 0.076, 3 + side)]
    roll = pole([(-0.185, 0.0, 0.428), (-0.06, -0.004, 0.424), (0.07, 0.004, 0.426), (0.185, 0.0, 0.430)], [0.054, 0.060, 0.058, 0.054], "blanket", 9, seed=9, rough=0.05)
    ties = [pole([(x, 0.062 * np.sin(angle), 0.427 + 0.062 * np.cos(angle)) for angle in np.linspace(0, 2 * np.pi, 9)], [0.010] * 9, "strap", 4, seed=12 + index) for index, x in enumerate((-0.105, 0.105))]
    return Prop([bag, *straps, roll, *ties], 512, mud=0.0, moss=0.0, shade_reach=0.10)


def buckled(x: float, seed: int) -> list[Part]:
    """One of a flap's straps, from its top down its front, and the buckle it ends in."""
    line = [(x, -0.060, 0.385), (x, -0.120, 0.352), (x, -0.142, 0.270), (x, -0.146, 0.150)]
    down = [beam(start, end, 0.034, 0.012, "strap", seed + index, (0, -1, 0.3), cuts=0, bend=0, rough=0) for index, (start, end) in enumerate(zip(line, line[1:], strict=False))]
    ring = [(x + across * 0.026, -0.158, 0.192 + up * 0.024) for across, up in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]
    return [*down, pole(ring, [0.007] * len(ring), "brass", 4, seed=seed + 20)]


def coin_chest() -> Prop:
    """A little open chest of iron-bound oak, heaped with coins, with a ring at each end: as much as one can hug and still walk."""
    wide, deep, high, thick, lies = 0.62, 0.33, 0.27, 0.030, 0.215
    parts = [part for seed, y in ((1, -deep / 2), (2, deep / 2)) for part in boards((-wide / 2, y, 0.02), (0, 0, high), (wide, 0, 0), 2, thick, "dark_wood", seed, 0.006, 0.02)]
    parts += [part for seed, x in ((3, thick / 2 - wide / 2), (4, wide / 2 - thick / 2)) for part in boards((x, -deep / 2, 0.02), (0, 0, high), (0, deep, 0), 2, thick, "dark_wood", seed, 0.006, 0.02)]
    parts += [beam((x * wide, side * (deep / 2 + 0.022), 0.0), (x * wide, side * (deep / 2 + 0.022), high + 0.035), 0.055, 0.016, "iron", 10 + index + 2 * side, (0, side, 0), cuts=0) for side in (-1, 1) for index, x in enumerate((-0.36, 0.36))]
    parts += [beam((-wide / 2, side * (deep / 2 + 0.014), high + 0.012), (wide / 2, side * (deep / 2 + 0.014), high + 0.012), 0.035, 0.018, "iron", 20 + side, (0, side, 0), cuts=0) for side in (-1, 1)]
    parts.append(beam((-0.05, -deep / 2 - 0.036, high * 0.66), (0.05, -deep / 2 - 0.036, high * 0.66), 0.11, 0.022, "bronze", 24, cuts=0, bend=0))
    parts += [nail((x * wide, -deep / 2 - 0.032, z), FRONT, 0.010, 30 + index) for index, (x, z) in enumerate((x, z) for x in (-0.36, 0.36) for z in (0.05, high * 0.55))]
    parts += [*heap(wide - 2 * thick, deep - thick, lies), *loose_coins(wide - 2 * thick, deep - thick, lies)]
    return Prop(parts, 512, mud=0.08, moss=0.0, shade_reach=0.12)


def heap(wide: float, deep: float, lies: float) -> list[Part]:
    """The coins as a whole, higher in the middle, up to the chest's sides."""
    rises = ((1.0, 0.0), (0.72, 0.045), (0.40, 0.075), (0.0, 0.088))
    mound = lathe([(share, high) for share, high in rises], "coins", 16, seed=40, rough=0.03, smooth_skin=True)
    # Over the rim of the round mound the corners of the chest are filled level.
    level = beam((-wide / 2, 0, lies - 0.02), (wide / 2, 0, lies - 0.02), deep, 0.05, "coins", 41, (0, 0, 1), cuts=0, bend=0, rough=0)
    return [level, mound.but(points=(mound.points * (wide * 0.49, deep * 0.49, 1) + (0, 0, lies)).astype(np.float32))]


def loose_coins(wide: float, deep: float, lies: float) -> list[Part]:
    """Coins that lie on top at angles of their own, so that the heap reads as coins from near."""
    rng = np.random.default_rng(7)
    made = []
    for index in range(16):
        x, y = rng.uniform(-0.42, 0.42) * wide, rng.uniform(-0.38, 0.38) * deep
        rise = 0.088 * max(0.0, 1 - np.hypot(x / (wide * 0.49), y / (deep * 0.49)) ** 1.6)
        made.append(lathe([(0.030, -0.004), (0.030, 0.004), (0.0, 0.004)], "gilt", 8, (x, y, lies + rise + 0.010), turned((rng.uniform(-38, 38), rng.uniform(-38, 38), 0)), 50 + index))
    return made
