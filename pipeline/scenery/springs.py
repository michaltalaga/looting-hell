"""Where the rivers of Hell begin: the head of something huge, turned to stone while it screamed, with a river running out of its mouth."""
import numpy as np

import remains
from forms import Form, ball, limb, placed, slab
from part import Part, Prop, Stain, Vector, turned
from sculpted import sculpted
from woods import face_of

STONE = ("prop",)
FACE = 3.9
"""How tall the whole face would be, in metres; it lies sunk to its lower lip."""
AT = np.array((0.10, 0.12, 1.02))
"""The middle of the face."""
CELL = 0.085
"""How finely the crag is sculpted, in metres."""
CRAG = (
    ((-1.05, 0.65, 0.55), (0.70, 0.85, 1.10), (14, -24, 34)),
    ((-1.15, -0.55, 0.45), (0.65, 0.70, 0.95), (-18, -20, -28)),
    ((-0.55, 1.50, 0.40), (0.85, 0.66, 0.85), (-14, 16, -30)),
    ((-0.60, -1.35, 0.30), (0.95, 0.62, 0.72), (20, 12, 24)),
    ((0.55, 1.75, 0.15), (0.80, 0.42, 0.50), (10, -16, 26)),
    ((0.30, -1.80, 0.10), (0.75, 0.36, 0.42), (-12, 14, -14)),
)
"""The boulders it lies back in: the middle of each, half its size, and how it is turned."""
TEETH = ((-0.125, 0.034), (-0.068, 0.046), (-0.010, 0.040), (0.105, 0.048))
"""Where its upper teeth hang, across its mouth, and how long each is; the gaps are where some broke off."""


def head(lean: float, roll: float, seed: int) -> list[Part]:
    """The head lying back in the crag it is part of, this far, and rolled this far to its side. Its mouth is at the ground and looks along the river (+x), a little to the front (-y), so that whoever plays sees its face. One of its hands claws at the bank."""
    looks = turned((-lean, roll, 74))
    rng = np.random.default_rng(seed)
    face = [
        *face_of("crag"),
        *[ball((side * 0.155, -0.31, 0.095), (0.10, 0.17, 0.082), STONE, "hollow", turned((0, side * 16, 0)), melt=0.02, cut=True) for side in (-1, 1)],
        ball((0, -0.27, -0.30), (0.20, 0.27, 0.21), STONE, "hollow", melt=0.03, cut=True),
    ]
    forms: list[Form] = [ball((-0.85, 0.15, 0.50), (1.05, 1.35, 1.40), STONE, "crag")]
    forms += [slab(at, half, STONE, "crag", turned(np.array(turn) + rng.uniform(-9, 9, 3)), 0.12, melt=0.10) for at, half, turn in CRAG]
    forms += [placed(form, AT, FACE, looks) for form in face]
    # The fingers, each bent at its knuckle, their tips in the ground.
    for finger, reach in enumerate((0.70, 0.86, 0.82, 0.62)):
        root = np.array((0.95 + 0.27 * finger, -2.02, 0.22))
        forms.append(limb([root, root + (0.03, 0.42 * reach, 0.34), root + (0.05, 0.86 * reach, -0.16)], [0.15, 0.125, 0.09], STONE, "crag", melt=0.06))
    forms.append(slab((1.32, -2.08, 0.06), (0.56, 0.20, 0.24), STONE, "crag", turned((8, 0, 4)), 0.10, melt=0.12))
    teeth = [sculpted([ball((0, 0, 0), (0.10, 0.10, 0.10 + long * 3), STONE, "bone")], 0.05, 60, AT + FACE * looks @ np.array((across, -0.235 + 1.6 * across**2, -0.115)), looks, seed=seed + index) for index, (across, long) in enumerate(TEETH)]
    return [sculpted(forms, CELL, 2700, seed=seed), *teeth]


def rubble(seed: int, places: tuple[Vector, ...]) -> list[Part]:
    """Broken stone at the foot of the crag."""
    rng = np.random.default_rng(seed)
    return [sculpted([slab((0, 0, 0), rng.uniform(0.10, 0.26, 3), STONE, "crag", turned(rng.uniform(-30, 30, 3)), 0.04)], 0.06, 44, at, seed=seed + index) for index, at in enumerate(places)]


def spring(parts: list[Part], stain: str, moss: float) -> Prop:
    """What was running over its lips for ages has coloured them."""
    return Prop(parts, 1024, mud=0.25, moss=moss, shade_reach=0.9, stains=(Stain(stain, (0.95, -0.25, 0.25), (0.95, 1.25, 0.65)),))


def blood_spring() -> Prop:
    skulls = [remains.skull((1.62, -1.45, 0.16), 0.30, (-10, 16, 50), triangles=200, seed=2), remains.skull((-0.2, -1.95, 0.55), 0.28, (-20, -20, 10), jaw=False, triangles=180, seed=4)]
    return spring([*head(40, -5, 3), *rubble(5, ((1.55, 1.55, 0.05), (1.85, 1.30, 0.03), (0.4, 2.15, 0.05))), *skulls], "blood", 0.10)


def black_spring() -> Prop:
    """The dead who never paid the ferryman wait at it, and candles are lit for them."""
    lit = [candle for at, seed in (((0.05, -2.0, 0.55), 11), ((0.28, -2.05, 0.50), 12), ((-0.12, -2.08, 0.50), 13)) for candle in remains.candle(at, 0.16, 0.035, seed)]
    bones = [remains.skull((1.70, 1.40, 0.14), 0.30, (-14, -10, 120), triangles=200, seed=6), *remains.ribs((1.55, -1.42, 0.10), 0.62, (80, 10, 30), 5, 7)]
    return spring([*head(34, 9, 21), *rubble(23, ((1.60, 1.70, 0.05), (1.90, 1.55, 0.03))), *bones, *lit], "soot", 0.45)


def pitch_spring() -> Prop:
    """Arms reach out of the pitch at its lips."""
    arms = [part for at, turn, seed in (((1.55, 0.55, 0.0), (10, -14, 40), 31), ((1.80, -0.45, 0.0), (-8, 12, 200), 32)) for part in remains.claw(at, 0.24, turn, 1.3, seed, "charred")]
    return spring([*head(46, -12, 41), *rubble(43, ((1.50, 1.60, 0.05), (1.80, 1.35, 0.03), (1.85, -1.50, 0.03))), *arms], "soot", 0.0)
