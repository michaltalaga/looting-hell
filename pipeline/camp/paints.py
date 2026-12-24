"""What only a camp at the gate of Hell is made of, beside the scenery's own surfaces: masonry grown together with skin, a staring eye, gilt, and the dyed cloth of tents."""
from collections.abc import Callable

import numpy as np

import grim
from noise import blotches, cloudy, pebbles, strands
from paint import Coat, mix, rgb, rise
from surfaces import MORTAR, SHINING, STONE, STONE_DARK, STONE_PALE, SURFACES, WOOD_DEEP, Place, as_grim, courses, linen, stones

SKIN_STONE, SKIN_STONE_DARK, SKIN_STONE_RED = rgb("#7a6151"), rgb("#33241d"), rgb("#7c3a28")
LIP, LIP_DARK = rgb("#5a2a1e"), rgb("#23100c")
GILT, GILT_DARK = rgb("#c08a2e"), rgb("#4a2f10")
STRIP = 0.62
"""How wide the strips are that a tent is sewn from, in metres."""
BLOCK_WIDE, BLOCK_HIGH = 0.85, 0.46
"""The size of the blocks the gate is built of, in metres."""


def great_masonry(spots: Place) -> Coat:
    """A wall of blocks that took two oxen each, laid where it stands."""
    there, out = spots.there, spots.out_there
    across = np.where(np.abs(out[:, 0]) > 0.72, there[:, 1], there[:, 0])
    up = np.where(np.abs(out[:, 2]) > 0.8, there[:, 1], there[:, 2])
    level = Place(**{**vars(spots), "seed": np.zeros_like(spots.seed)})
    wall = stones(spots, *courses(across, up, level, BLOCK_WIDE, BLOCK_HIGH), joint=max(0.035, 1.4 * spots.texel))
    return Coat(wall.colour * np.array((1.08, 0.95, 0.86), np.float32), 0.92, 0, np.asarray(wall.relief) * 2.2)


def living_masonry(spots: Place) -> Coat:
    """Great blocks laid round a face, grown over in places by a hide as hard as they are."""
    wall, hide = great_masonry(spots), leather(spots)
    grown = rise(cloudy(spots.there, 2.6, 601, 4) + 0.05 * (blotches(spots.there, 0.3, 602) - 0.5), 0.50, 0.545)
    return Coat(mix(wall.colour, hide.colour, grown), 0.92, 0, np.asarray(wall.relief) * (1 - grown) + np.asarray(hide.relief) * grown)


def cobbles(spots: Place) -> Coat:
    """Round stones trodden into the mud, their crowns polished by carts."""
    stone, which = pebbles(spots.there * (1, 1, 0.2), 0.27, 605)
    crown = rise(stone, 0.10, 0.45)
    colour = mix(mix(STONE_DARK, STONE, which), STONE_PALE, 0.35 * crown * which)
    return Coat(mix(rgb("#2a1f17"), colour, rise(stone, 0.03, 0.16)), 0.9 - 0.3 * crown, 0, 0.035 * crown)


def leather(spots: Place) -> Coat:
    """Hide like cracked rock, flushed red where the fire is behind it."""
    there = spots.there
    crazed, which = pebbles(there * (1, 1, 1.7) + 0.35 * (cloudy(there, 0.6, 614)[:, None] - 0.5), 0.75, 611)
    wrinkle = rise(crazed, 0.13, 0.02)
    aged = cloudy(there, 1.3, 612, 4)
    colour = mix(mix(SKIN_STONE, SKIN_STONE_DARK, rise(aged, 0.60, 0.30)), SKIN_STONE_RED, 0.6 * rise(cloudy(there, 1.9, 613), 0.52, 0.75))
    pores = blotches(there, 0.10, 615)
    return Coat(mix(colour * (0.84 + 0.18 * which + 0.22 * pores)[:, None], MORTAR, 0.62 * wrinkle), 0.86, 0, 0.040 * rise(crazed, 0, 0.35) + 0.012 * pores)


def lip(spots: Place) -> Coat:
    """The wet red rim of a mouth, split by heat."""
    there = spots.there
    split = rise(strands(there, spots.grain, spots.fine(0.10), 0.5, 621), 0.66, 0.86)
    colour = mix(mix(LIP, LIP_DARK, rise(cloudy(there, 0.8, 622), 0.42, 0.72)), WOOD_DEEP, 0.7 * split)
    return Coat(colour, 0.5, 0, 0.03 * (1 - split))


def staring_eye(spots: Place) -> Coat:
    """An eye that looks to its part's own front (-y): a black pupil in an iris lit from behind, on a bloodshot ball."""
    own = spots.own / np.maximum(np.linalg.norm(spots.own, axis=-1, keepdims=True), 1e-6)
    off = np.degrees(np.arccos(np.clip(-own[:, 1], -1, 1)))
    round_it = np.arctan2(own[:, 2], own[:, 0])
    rays = 0.5 + 0.5 * np.sin(round_it * 23 + 4 * cloudy(own, 0.3, 631))
    veins = rise(np.abs(cloudy(own * (1, 0.4, 1), 0.16, 632, 4) - 0.5), 0.022, 0.0) * rise(off, 26, 50)
    ball = mix(mix(rgb("#a8977a"), rgb("#4d3a2a"), rise(off, 42, 85)), rgb("#6d1510"), 0.8 * veins)
    iris = mix(rgb("#c9a25a"), rgb("#4a2a14"), 0.35 + 0.65 * rays * rise(off, 8, 21))
    lit = (off > 8) & (off < 22)
    colour = np.where(lit[:, None], iris, ball)
    colour = np.where((off <= 8)[:, None], rgb("#050303"), colour)
    colour = mix(colour, rgb("#120806"), rise(np.abs(off - 22), 2.4, 0.4))
    return Coat(colour, 0.25, 0, 0, np.where(lit, 0.45, 0.0))


def gilt(spots: Place) -> Coat:
    """Church gold, rubbed and filthy."""
    dull = rise(cloudy(spots.at, 0.07, 641, 4), 0.40, 0.72)
    return Coat(mix(GILT, GILT_DARK, 0.85 * dull), 0.38 + 0.3 * dull, 0.35 * (1 - dull), 0.002 * blotches(spots.at, 0.02, 642))


def silver(spots: Place) -> Coat:
    dull = rise(cloudy(spots.at, 0.08, 643, 4), 0.42, 0.74)
    return Coat(mix(rgb("#8f8a80"), rgb("#2b2724"), 0.8 * dull), 0.35 + 0.3 * dull, 0.35 * (1 - dull), 0.002 * blotches(spots.at, 0.02, 644))


def canvas(tint: str, seed: int) -> Callable[[Place], Coat]:
    """Sailcloth sewn from strips, rained on for a year: long pale runs, grey bloom, seams."""
    dye = rgb(tint)

    def paint(spots: Place) -> Coat:
        own = spots.own
        run = cloudy(np.stack([own[:, 0] * 0.18, own[:, 1], np.full(len(own), 3.0 * seed)], -1), 0.16, 661 + seed)
        bloom = cloudy(spots.there, 0.9, 662 + seed, 4)
        off = np.abs(own[:, 1] / STRIP - np.round(own[:, 1] / STRIP)) * STRIP
        seam = rise(off, spots.fine(0.012), 0)
        weave = 0.94 + 0.12 * blotches(spots.at, 0.05, 663 + seed)
        colour = dye * ((0.72 + 0.5 * run) * weave)[:, None]
        return Coat(mix(mix(colour, dye * 0.42, 0.7 * rise(bloom, 0.52, 0.78)), WOOD_DEEP, 0.55 * seam), 0.95, 0, 0.006 * run - 0.005 * seam)

    return paint


def striped(one: str, other: str, wide: float, seed: int) -> Callable[[Place], Coat]:
    """Canvas of two colours, whose stripes run down it (its own x)."""
    first, second = canvas(one, seed), canvas(other, seed + 1)

    def paint(spots: Place) -> Coat:
        strip = np.floor(spots.own[:, 1] / wide)
        seam = rise(np.abs(spots.own[:, 1] / wide - np.round(spots.own[:, 1] / wide)) * wide, spots.fine(0.014), 0)
        coat, off = first(spots), second(spots)
        odd = (strip % 2).astype(np.float32)
        return Coat(mix(mix(coat.colour, off.colour, odd), WOOD_DEEP, 0.5 * seam), 0.95, 0, coat.relief - 0.004 * seam)

    return paint


def painted_saint(spots: Place) -> Coat:
    """An altar panel: a dark figure with a gold ring round its head, on red, blistered by heat."""
    x, y = spots.own[:, 0] / spots.half[:, 0], spots.own[:, 1] / spots.half[:, 1]
    ground = mix(rgb("#6a1710"), rgb("#2f0c0a"), cloudy(spots.at, 0.12, 651))
    ring = np.abs(np.hypot(x, (y - 0.45) * 1.3) - 0.36) < 0.09
    face = np.hypot(x, (y - 0.42) * 1.2) < 0.24
    robe = (np.abs(x) < 0.30 + 0.45 * np.clip(0.2 - y, 0, 1)) & (y < 0.2)
    colour = np.where(robe[:, None], rgb("#1d2a38"), ground)
    colour = np.where(ring[:, None], rgb("#c08a2e"), colour)
    colour = np.where(face[:, None], rgb("#a07a58"), colour)
    blistered = rise(cloudy(spots.at, 0.05, 652, 4), 0.58, 0.68)
    return Coat(mix(colour, WOOD_DEEP, 0.8 * blistered), 0.6, 0, -0.003 * blistered)


SURFACES.update(
    {
        "great_masonry": great_masonry,
        "living_masonry": living_masonry,
        "cobbles": cobbles,
        "leather": leather,
        "lip": lip,
        "staring_eye": staring_eye,
        "gilt": gilt,
        "silver": silver,
        "painted_saint": painted_saint,
        "sailcloth": canvas("#8d8068", 11),
        "bandage": linen("#c4b797", 12),
        "blanket": linen("#5b4a3c", 13),
        "red_stripes": striped("#9a2c1c", "#b0a184", 0.42, 14),
        "gold_stripes": striped("#a8762a", "#3a2f2c", 0.42, 16),
        "strap": as_grim(grim.strap),
    }
)
SHINING.add("staring_eye")
