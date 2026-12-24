"""The gate of Hell at the head of the road: Bruegel's great face, half masonry and half beast, whose mouth is the way in."""
import numpy as np

import remains
import woods
from forms import ball, limb
from part import Part, Prop, Stain, all_moved, larger, lathe, pole, turned
from sculpted import sculpted
from timber import beam, boards

FACE = ("prop",)
STONE, HIDE, RIM = "living_masonry", "leather", "lip"
CLAY_STEP = 0.24
"""The size of the cells the face is drawn from, in metres: it is thirteen metres high."""


def gate() -> Prop:
    """The face, its teeth and eyes, the walls it has grown into, and what people have built on its head."""
    parts = [sculpted(face(), CLAY_STEP, 5200, seed=1)]
    parts += [sculpted([ball((0, 0, 0), 1.42, FACE, "staring_eye")], 0.2, 420, (side * 2.75, -2.55, 8.15), turned((6, 0, side * -7)), seed=2 + side) for side in (-1, 1)]
    parts += teeth() + throat() + shutter() + walls() + crown()
    stains = (Stain("soot", (0, -3.4, 5.6), (3.6, 2.2, 1.6)), Stain("soot", (0, -2.0, 3.0), (3.4, 3.0, 3.4)), Stain("blood", (0, -4.2, 0.9), (3.2, 1.6, 1.6)), Stain("soot", (6.3, 0, 9.4), (1.6, 1.8, 1.6)))
    return Prop(parts, 2048, mud=0.9, moss=0.22, shade_reach=1.6, stains=stains)


def face() -> list:
    """A wide head sunk in the hillside up to its chin: heavy brows over round eyes, a broad nose, and a mouth open from the ground up."""
    both = (-1, 1)
    return [
        ball((0, 2.6, 6.2), (6.4, 5.0, 6.3), FACE, STONE),
        ball((0, 1.8, 10.0), (5.3, 4.2, 2.9), FACE, STONE, melt=1.2),
        # Cheeks and jowls, down to the ground on either side of the mouth.
        *[ball((side * 4.35, -0.7, 5.2), (1.9, 1.9, 1.8), FACE, HIDE, melt=1.0) for side in both],
        *[limb([(side * 5.3, -0.6, 5.4), (side * 5.0, -1.4, 3.0), (side * 4.6, -1.6, -0.4)], [1.5, 1.45, 1.7], FACE, STONE, melt=0.9) for side in both],
        # Sockets, and the lids that ring them.
        *[ball((side * 2.75, -3.0, 8.15), (1.55, 1.6, 1.45), FACE, "hollow", melt=0.25, cut=True) for side in both],
        *[limb([(side * 1.25, -2.65, 7.9), (side * 1.75, -3.0, 6.95), (side * 2.9, -2.95, 6.6), (side * 4.05, -2.3, 7.2)], [0.30, 0.42, 0.44, 0.30], FACE, HIDE, melt=0.35) for side in both],
        # Brows raised over a stare with nobody behind it.
        *[limb([(side * 0.85, -3.0, 9.55), (side * 1.9, -3.25, 10.15), (side * 3.3, -2.85, 10.1), (side * 4.75, -1.4, 9.0)], [0.50, 0.72, 0.74, 0.45], FACE, STONE, melt=0.5) for side in both],
        # A squashed nose with wide nostrils.
        limb([(0, -2.6, 9.0), (0, -3.5, 7.6), (0, -4.2, 6.75)], [0.60, 0.78, 1.0], FACE, HIDE, melt=0.6),
        *[ball((side * 0.95, -3.75, 6.6), (0.62, 0.72, 0.58), FACE, HIDE, melt=0.4) for side in both],
        *[ball((side * 0.62, -4.55, 6.32), (0.33, 0.55, 0.30), FACE, "hollow", melt=0.12, cut=True) for side in both],
        # The mouth: its rim first, then the hole, wide as a cart road.
        limb([(-3.9, -2.2, -0.4), (-3.95, -2.9, 2.4), (-2.7, -3.35, 4.75), (0, -3.75, 5.45), (2.7, -3.35, 4.75), (3.95, -2.9, 2.4), (3.9, -2.2, -0.4)], [0.50, 0.55, 0.50, 0.46, 0.50, 0.55, 0.50], FACE, RIM, melt=0.7),
        ball((0, -1.6, 1.6), (3.35, 5.6, 3.35), FACE, "pit", melt=0.2, cut=True),
        # Ears like a bat's, torn.
        *[limb([(side * 5.9, 1.2, 7.6), (side * 7.1, 0.9, 8.9), (side * 7.6, 1.1, 10.6)], [(0.6, 1.2), (0.45, 1.0), (0.12, 0.25)], FACE, HIDE, melt=0.6) for side in both],
        # Folds between the brows and beside the nose.
        *[limb([(side * 0.35, -3.6, 9.0), (side * 0.30, -3.3, 10.2)], [0.16, 0.10], FACE, "hollow", melt=0.12, cut=True) for side in both],
        *[limb([(side * 1.8, -3.9, 6.5), (side * 3.0, -3.3, 5.7), (side * 4.3, -2.7, 4.3)], [0.16, 0.20, 0.10], FACE, "hollow", melt=0.2, cut=True) for side in both],
    ]


def teeth() -> list[Part]:
    """Uneven, broken and brown: most hang from the upper lip, a few stand by the road like bollards."""
    rng = np.random.default_rng(7)
    made = []
    for index, across in enumerate(np.linspace(-2.75, 2.75, 9)):
        if index == 5:
            continue
        high = 5.05 - 0.085 * across**2 + 0.12
        long, wide = rng.uniform(0.85, 1.5) * (1.25 if index in (2, 6) else 1), rng.uniform(0.27, 0.34)
        made.append(lathe([(wide, 0.0), (wide * 0.98, long * 0.35), (wide * 0.62, long * 0.8), (0.04, long)], "bone", 7, (across, -3.45 + 0.06 * across**2, high), turned((180 + rng.uniform(-8, 8), rng.uniform(-9, 9), 0)), 20 + index, 0.10))
    for index, (across, long) in enumerate(((-3.15, 1.35), (-2.55, 0.8), (2.6, 1.0), (3.2, 1.5))):
        made.append(lathe([(0.40, -0.3), (0.36, long * 0.4), (0.22, long * 0.85), (0.05, long)], "bone", 7, (across, -3.5, 0.0), turned((6, -across * 3, 0)), 40 + index, 0.10))
    return made


def throat() -> list[Part]:
    """The fire far back in its throat, and the way down to it."""
    embers = [ball((0, 0.6, 0.4), (3.2, 1.0, 3.4), FACE, "ember"), ball((0, -1.6, -2.1), (3.0, 3.2, 0.7), FACE, "coals", melt=0.5), ball((-1.4, -1.0, -1.7), (0.9, 0.9, 0.8), FACE, "coals", melt=0.3), ball((1.6, -0.6, -1.6), (1.0, 0.9, 1.0), FACE, "coals", melt=0.3)]
    parts = [sculpted(embers, 0.3, 420, (0, 2.4, 2.0), seed=50)]
    parts += [beam((-2.9, y, 0.02 + 0.03 * index), (2.9, y, 0.03 * index), 0.9, 0.24, "rock", 52 + index, (0, 0, 1), 0.004, 0.08, 1) for index, y in enumerate((-4.6, -3.7, -2.8))]
    return parts


def shutter() -> list[Part]:
    """A wooden shutter hung for an eyelid over its left eye, propped half open with a pole."""
    lid = boards((-0.95, 0, 0.0), (3.4, 0, 0), (0, 0, -1.75), 7, 0.10, "wood", 60, 0.05, 0.05, broken=(5,))
    lid += [beam((-1.05, -0.09, z), (2.55, -0.09, z), 0.20, 0.09, "dark_wood", 68 + index, cuts=1) for index, z in enumerate((-0.35, -1.25))]
    lid += [beam((x, -0.15, 0.10), (x, -0.15, -1.45), 0.13, 0.05, "iron", 71 + index, cuts=0) for index, x in enumerate((-0.4, 1.9))]
    made = all_moved(lid, (2.0, -4.15, 9.65), turned((-34, 0, 9)))
    made.append(pole([(3.3, -4.2, 6.4), (3.45, -4.95, 8.35)], [0.075, 0.06], "wood", 5, seed=74, rough=0.08))
    return made


def walls() -> list[Part]:
    """Bastions the head has grown between, their tops broken, and chains from ear to wall."""
    made = []
    for side in (-1, 1):
        x = side * 8.2
        made += [beam((x, 1.6, -0.6), (x + side * 0.12, 1.7, 7.2 if side < 0 else 5.9), 3.3, 4.0, "great_masonry", 80 + side, cuts=2, rough=0.03, narrow=0.90, fineness=0.6)]
        made += [beam((x + step * 1.05, -0.25 + 0.05 * step, 7.0 if side < 0 else 5.7), (x + step * 1.05, -0.2, (8.0 if side < 0 else 6.6) - 0.35 * (step == side)), 0.72, 0.62, "great_masonry", 84 + side * 4 + step, cuts=0, rough=0.07) for step in (-1, 0, 1)]
        made += remains.chain([(side * 7.2, 0.4, 9.2), (side * 7.9, -0.4, 7.9), (side * 8.6, -0.5, 7.4)], 0.42, 90 + side)
    # A lit slit in each, and a cage on a beam from the taller.
    made += [beam((side * 8.2 - 0.2, -0.62, 3.6), (side * 8.2 + 0.2, -0.62, 3.6), 1.25, 0.06, "ember", 94 + side, bend=0, rough=0, cuts=0) for side in (-1, 1)]
    made += [beam((-8.4, 0.6, 6.5), (-8.5, -2.6, 6.8), 0.24, 0.24, "dark_wood", 97, (0, 0, 1), cuts=1, ends=("sawn", "sharp"))]
    made += [part for part in all_moved([larger(piece, 1.5) for piece in remains.cage((0, 0, 0), 1.35, 0.66, 98)], (-8.5, -2.3, 6.0))]
    return made


def crown() -> list[Part]:
    """Dead trees for hair, a leaning watch-hut with a light in it, a gallows, and merlons along the brow."""
    made = []
    for index, (x, y, z, size, turn) in enumerate(((-3.3, 1.2, 11.5, 0.95, 20), (0.6, 2.6, 12.4, 0.8, 140), (4.4, 2.0, 10.9, 0.75, 250))):
        rng = np.random.default_rng(100 + index)
        tree = [pole([(0, 0, -0.5), (0.05, 0.02, 0.9), (-0.12, 0.05, 1.9)], [0.30, 0.22, 0.17], "bark", 6, 2, 110 + index, rough=0.14, ends=(False, False))]
        for number, (way, long) in enumerate((((-0.6, 0.1, 1.0), 1.5), ((0.7, -0.3, 0.9), 1.4), ((0.1, 0.6, 1.1), 1.3))):
            tree += woods.grown(np.array((-0.1, 0.05, 1.85)), np.array(way), long, 0.13, rng, 1, 120 + index * 10 + number, sides=5)
        made += all_moved([larger(part, size * 1.5) for part in tree], (x, y, z), turned((0, 0, turn)))
    hut = [beam((0, 0, 0), (0.05, 0, 1.7), 1.5, 1.4, "dark_wood", 140, cuts=0, rough=0.04), beam((-0.25, -0.73, 0.95), (0.25, -0.73, 0.95), 0.5, 0.05, "ember", 141, cuts=0, bend=0, rough=0)]
    hut += [beam((side * 0.98, 0, 1.55), (0, 0, 2.55), 1.8, 0.12, "wood", 142 + side, (side * 0.7, 0, 0.7), cuts=0, rough=0.05) for side in (-1, 1)]
    made += all_moved(hut, (2.4, -0.3, 12.15), turned((0, 7, 12)))
    made += [beam((-1.2, -1.2, 11.9), (-1.35, -1.25, 14.4), 0.20, 0.20, "dark_wood", 150, cuts=1), beam((-1.45, -1.25, 14.3), (0.25, -1.45, 14.35), 0.18, 0.18, "dark_wood", 151, cuts=1), beam((-1.3, -1.25, 13.6), (-0.6, -1.33, 14.3), 0.12, 0.12, "dark_wood", 152, cuts=0)]
    made += [remains.rope([(0.05, -1.43, 14.3), (0.06, -1.43, 13.5)], 0.035, 1, 153), *remains.shrouded((0.06, -1.43, 13.5), (0.06, -1.43, 11.9), 0.24, 154)]
    made += [beam((x, -1.5 + 0.055 * x * x, 11.3 - 0.075 * x * x), (x, -1.45 + 0.055 * x * x, 12.2 - 0.075 * x * x), 0.72, 0.62, "great_masonry", 160 + index, cuts=0, rough=0.08, ends=("sawn", "broken" if index % 3 == 1 else "sawn")) for index, x in enumerate((-4.3, -3.0, 0.9, 3.5, 4.6))]
    return made
