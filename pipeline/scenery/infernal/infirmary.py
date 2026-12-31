"""Hell's infirmary: a bed as long as the devils who lie in it, and somebody who was put to bed there by mistake."""
import numpy as np

import remains
from forms import Form, ball, limb, slab
from part import Part, Prop, Stain, lathe, pole, sheet, turned
from sculpted import sculpted
from timber import beam, boards

from infernal.bits import CLAY, beast_paw

SIDE, HEAD, FOOT = 1.12, 1.50, -1.50
"""How far to either side of its middle a bed's rails are, and how far behind and before it its two ends, in metres."""
LIES = 0.95
"""How high the mattress is; the game sets whoever rests on it down there (`rest` in the bed's content)."""


def sickbed() -> Prop:
    """A bed for a devil, twice as long as a man's: iron paws under it, a goat's skull at its head, made up as neatly as a nun would, and the patient's sheet nailed to its foot."""
    parts = [beast_paw((x * (SIDE - 0.02), y * 1.42, 0.0), 0, 0.46, 1 + index, "black_iron") for index, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    parts += [beam((side * SIDE, FOOT, 0.56), (side * SIDE, HEAD, 0.56), 0.28, 0.12, "dark_wood", 10 + side, (side, 0, 0), cuts=1) for side in (-1, 1)]
    parts += [beam((-SIDE, end, 0.56), (SIDE, end, 0.56), 0.28, 0.12, "dark_wood", 13 + index, (0, -1, 0), cuts=1) for index, end in enumerate((FOOT, HEAD))]
    parts += [pole([(side * SIDE, HEAD, 0.38), (side * SIDE, HEAD, 1.2), (side * (SIDE + 0.02), HEAD, 1.98)], [0.095, 0.085, 0.075], "dark_wood", 7, seed=16 + side) for side in (-1, 1)]
    parts += [pole([(side * SIDE, FOOT, 0.38), (side * SIDE, FOOT, 1.24)], [0.090, 0.075], "dark_wood", 7, seed=19 + side) for side in (-1, 1)]
    parts += [lathe([(0.05, 0.0), (0.10, 0.05), (0.115, 0.12), (0.08, 0.19), (0.03, 0.22), (0.0, 0.26)], "brass", 9, (side * SIDE, end, high), seed=22 + index) for index, (side, end, high) in enumerate(((-1, FOOT, 1.22), (1, FOOT, 1.22), (-1, HEAD, 1.96), (1, HEAD, 1.96)))]
    parts += boards((-SIDE + 0.06, HEAD, 0.66), (2 * SIDE - 0.12, 0, 0), (0, 0, 1.12), 7, 0.06, "red_boards", 30, 0.05, 0.04)
    parts += boards((-SIDE + 0.06, FOOT, 0.66), (2 * SIDE - 0.12, 0, 0), (0, 0, 0.44), 7, 0.06, "red_boards", 38, 0.02, 0.04)
    parts += [beam((-SIDE, HEAD, 1.84), (SIDE, HEAD, 1.84), 0.17, 0.12, "dark_wood", 46, cuts=1), beam((-SIDE, FOOT, 1.14), (SIDE, FOOT, 1.14), 0.14, 0.12, "dark_wood", 47, cuts=1)]
    parts += remains.beast_skull((0, HEAD - 0.13, 2.06), 0.66, (-6, 0, 0), 420, 50)
    parts += remains.parchment((0.42, FOOT - 0.075, 1.08), (0, -1, 0), 0.32, 0.42, 55, curl=0.10)
    parts += [*remains.candle((SIDE, FOOT + 0.55, 0.70), 0.15, 0.045, 58), *remains.candle((SIDE, FOOT + 0.72, 0.70), 0.09, 0.040, 60)]
    return Prop([*parts, *bedding()], 1024, mud=0.10, moss=0.0, shade_reach=0.35, stains=(Stain("blood", (-0.35, 0.95, 1.10), (0.22, 0.20, 0.14)), Stain("blood", (0.5, -0.9, 1.0), (0.20, 0.26, 0.10))))


def bedding() -> list[Part]:
    """A mattress of sacking, one pillow as wide as it, and a coverlet tucked in all round, its sheet turned down."""
    pillow = [slab((0, 1.17, 1.14), (0.86, 0.17, 0.27), CLAY, "bandage", turned((-24, 0, 0)), rounding=0.12), ball((0, 0.98, 1.24), (0.34, 0.12, 0.24), CLAY, "bandage", melt=0.10, cut=True)]
    return [
        sculpted([slab((0, 0, LIES - 0.17), (1.05, 1.42, 0.17), CLAY, "sacking", rounding=0.08)], 0.07, 240, seed=70),
        sculpted(pillow, 0.045, 320, seed=71),
        coverlet(0.44, FOOT + 0.10, 72),
        pole([(-SIDE + 0.03, 0.46, 0.93), (-0.5, 0.48, LIES + 0.055), (0.1, 0.45, LIES + 0.045), (0.6, 0.49, LIES + 0.055), (SIDE - 0.03, 0.46, 0.93)], [0.07, 0.085, 0.080, 0.085, 0.07], "bandage", 7, 1, 74, 0.10),
    ]


def coverlet(top: float, foot: float, seed: int) -> Part:
    """Heavy cloth over the mattress from `top` to `foot`, down over both of its sides and in under them."""
    rng = np.random.default_rng(seed)
    across = np.array([(-1.09, LIES - 0.26), (-1.13, LIES - 0.10), (-1.05, LIES + 0.015), (-0.70, LIES + 0.05), (-0.25, LIES + 0.055), (0.25, LIES + 0.05), (0.70, LIES + 0.055), (1.05, LIES + 0.015), (1.13, LIES - 0.10), (1.09, LIES - 0.26)])
    along = np.linspace(top, foot, 9)
    round_it = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(across, axis=0), axis=1))])
    uneven = rng.uniform(-0.022, 0.028, (len(along), len(across)))
    surface = np.array([[(x, y, z + bump) for (x, z), bump in zip(across, bumps, strict=True)] for y, bumps in zip(along, uneven, strict=True)], np.float32)
    flat = np.array([[(top - y, round_there, 0.0) for round_there in round_it] for y in along], np.float32)
    return sheet(surface, flat, "wine_cloth", seed=seed)


def patient() -> Prop:
    """Somebody sat up in a quilt to the chin, knees drawn up, only two hands and a face to be seen: the head is bandaged round and under the jaw, with a knot on either side just where a devil's horns would have been. As wide as the hands of whoever carries them out are apart (`pipeline/handling/loot.py`)."""
    quilt, skin = "quilt", "live_skin"
    wrapped = [
        ball((0, 0.05, 0.15), (0.30, 0.20, 0.17), CLAY, quilt),
        limb([(0, 0.08, 0.15), (0, 0.09, 0.40), (0, 0.06, 0.60)], [(0.24, 0.15), (0.22, 0.14), (0.15, 0.10)], CLAY, quilt, melt=0.06),
        *[limb([(side * 0.12, 0.02, 0.18), (side * 0.13, -0.12, 0.42), (side * 0.11, -0.16, 0.08)], [0.10, 0.085, 0.07], CLAY, quilt, melt=0.05) for side in (-1, 1)],
        ball((0, -0.06, 0.24), (0.15, 0.11, 0.20), CLAY, quilt, melt=0.07),
        *[ball((side * 0.215, 0.05, 0.46), (0.085, 0.12, 0.15), CLAY, quilt, melt=0.05) for side in (-1, 1)],
        limb([(-0.15, 0.06, 0.60), (-0.11, -0.07, 0.585), (0, -0.115, 0.57), (0.11, -0.07, 0.585), (0.15, 0.06, 0.60)], [0.045, 0.045, 0.045, 0.045, 0.045], CLAY, "bandage", melt=0.02),
        *[ball((side * 0.070, -0.155, 0.575), (0.036, 0.030, 0.036), CLAY, skin, melt=0.006) for side in (-1, 1)],
    ]
    return Prop([sculpted(wrapped, 0.016, 700, seed=1), *bandaged(skin)], 512, mud=0.0, moss=0.0, shade_reach=0.10, stains=tuple(Stain("blood", (side * 0.095, -0.03, 0.925), (0.045, 0.06, 0.035)) for side in (-1, 1)))


def bandaged(skin: str) -> list[Part]:
    """The patient's head, looking to the front, not sure what to make of it."""
    at = np.array((0, 0.0, 0.79))
    face: list[Form] = [
        ball((0, 0.02, 0.03), (0.105, 0.118, 0.125), CLAY, skin),
        limb([(0, -0.04, -0.05), (0, -0.075, -0.115)], [(0.075, 0.07), (0.045, 0.040)], CLAY, skin, melt=0.04),
        limb([(0, -0.095, 0.025), (0, -0.132, -0.020), (0, -0.112, -0.038)], [0.015, 0.023, 0.018], CLAY, skin, melt=0.018),
        *[ball((side * 0.045, -0.112, 0.018), (0.027, 0.030, 0.022), CLAY, "hollow", melt=0.010, cut=True, lined=True) for side in (-1, 1)],
        # One corner of the mouth is lower than the other.
        limb([(-0.032, -0.118, -0.082), (0, -0.128, -0.076), (0.034, -0.116, -0.088)], [0.006, 0.008, 0.006], CLAY, "hollow", melt=0.004, cut=True, lined=True),
    ]
    band: list[Form] = [ball((0, 0.022, 0.075), (0.119, 0.130, 0.098), CLAY, "bandage"), *[ball((side * 0.103, -0.01, 0.125), (0.036, 0.036, 0.034), CLAY, "bandage", melt=0.012) for side in (-1, 1)]]
    ends = [limb([(side * 0.105, -0.01, 0.13), (side * (0.105 + out), -0.01, 0.13 + up)], [0.022, 0.030], CLAY, "bandage", melt=0.008) for side in (-1, 1) for out, up in ((0.022, 0.062), (0.064, 0.004))]
    under_jaw = [(0.118 * np.cos(angle), 0.0 - 0.045 * max(0.0, -np.sin(angle)), 0.045 + (0.135 if np.sin(angle) > 0 else 0.185) * np.sin(angle)) for angle in np.linspace(0, 2 * np.pi, 13)]
    round_brow = [(0.124 * np.cos(angle), 0.022 + 0.134 * np.sin(angle), 0.050 + 0.010 * np.sin(2 * angle)) for angle in np.linspace(0, 2 * np.pi, 13)]
    return [
        sculpted(face, 0.009, 520, at, seed=2),
        sculpted([*band, *ends], 0.010, 420, at, seed=3),
        *[pole([at + (side * 0.045, -0.113, 0.016), at + (side * 0.045, -0.121, 0.016)], [0.022, 0.014], "bone", 7, seed=4 + side) for side in (-1, 1)],
        *[pole([at + (side * 0.045 + 0.004, -0.120, 0.014), at + (side * 0.045 + 0.004, -0.126, 0.014)], [0.010, 0.006], "pit", 6, seed=7 + side) for side in (-1, 1)],
        *[pole([at + place for place in line], [0.022] * len(line), "bandage", 5, seed=9 + index, ends=(False, False)) for index, line in enumerate((under_jaw, round_brow))],
    ]


SHAPES = {
    "grim_devils_sickbed": sickbed,
    "grim_patient_in_quilt": patient,
}
