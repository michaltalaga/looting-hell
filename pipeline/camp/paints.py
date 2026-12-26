"""What only a camp at the gate of Hell is made of, beside the scenery's own surfaces: dried mud and the people in it, the red light below, great masonry, gilt, and the dyed cloth of tents."""
from collections.abc import Callable

import numpy as np

import grim
from noise import blotches, cloudy, pebbles
from paint import Coat, mix, rgb, rise
from surfaces import EMBER, EMBER_LOW, STONE, STONE_DARK, STONE_PALE, SURFACES, WOOD_DEEP, Place, as_grim, courses, linen, soil, stones

GILT, GILT_DARK = rgb("#c08a2e"), rgb("#4a2f10")
DEAD, DEAD_DARK, DEAD_ASH, DEAD_DEEP = rgb("#37322e"), rgb("#1b1817"), rgb("#5d5750"), rgb("#070605")
BELOW, BELOW_HOT = rgb("#b81a0a"), rgb("#ff3214")
TAKEN, TAKEN_DARK, TAKEN_PALE = rgb("#6b625b"), rgb("#403935"), rgb("#8a7f75")
BEATEN, SCALE = rgb("#77716a"), rgb("#2b2522")
HOT_AS_FAR = 0.26
"""How far from where it is beaten iron out of the fire still glows, in metres."""
STRIP = 0.62
"""How wide the strips are that a tent is sewn from, in metres."""
BLOCK_WIDE, BLOCK_HIGH = 0.85, 0.46
"""The size of the blocks a great wall is built of, in metres."""


def great_masonry(spots: Place) -> Coat:
    """A wall of blocks that took two oxen each, laid where it stands."""
    there, out = spots.there, spots.out_there
    across = np.where(np.abs(out[:, 0]) > 0.72, there[:, 1], there[:, 0])
    up = np.where(np.abs(out[:, 2]) > 0.8, there[:, 1], there[:, 2])
    level = Place(**{**vars(spots), "seed": np.zeros_like(spots.seed)})
    wall = stones(spots, *courses(across, up, level, BLOCK_WIDE, BLOCK_HIGH), joint=max(0.035, 1.4 * spots.texel))
    return Coat(wall.colour * np.array((1.08, 0.95, 0.86), np.float32), 0.92, 0, np.asarray(wall.relief) * 2.2)


def cobbles(spots: Place) -> Coat:
    """Round stones trodden into the mud, their crowns polished by carts."""
    stone, which = pebbles(spots.there * (1, 1, 0.2), 0.27, 605)
    crown = rise(stone, 0.10, 0.45)
    colour = mix(mix(STONE_DARK, STONE, which), STONE_PALE, 0.35 * crown * which)
    return Coat(mix(rgb("#2a1f17"), colour, rise(stone, 0.03, 0.16)), 0.9 - 0.3 * crown, 0, 0.035 * crown)


def dead_mud(spots: Place) -> Coat:
    """Black mud dried for ages: flat plates parted by thin deep cracks, finer cracks across some of them, ash lying on what faces up."""
    there = spots.own
    drawn = there + 0.9 * np.stack([cloudy(there, 1.7, seed) - 0.5 for seed in (711, 717, 718)], -1)
    plate, which = pebbles(drawn, 0.95, 712)
    chip, small = pebbles(drawn, 0.36, 713)
    whole = rise(cloudy(there, 3.2, 719), 0.64, 0.40)
    gap, hair = (0.3 + 0.7 * whole) * rise(plate, spots.fine(0.045) / 0.6, 0.01), whole * rise(chip, spots.fine(0.03) / 0.23, 0.02) * rise(which, 0.35, 0.6)
    aged, grain = cloudy(there, 2.4, 714, 4), cloudy(there, 0.16, 716)
    colour = mix(mix(DEAD, DEAD_DARK, rise(aged, 0.60, 0.36)), DEAD_ASH, 0.6 * rise(spots.out[:, 2] + 0.9 * (cloudy(there, 0.7, 715) - 0.5), 0.35, 0.95))
    colour = colour * (0.80 + 0.12 * which + 0.06 * small + 0.24 * grain)[:, None]
    split = np.maximum(gap, 0.6 * hair)
    return Coat(mix(colour, DEAD_DEEP, 0.9 * split), 0.66 + 0.3 * split, 0, (0.3 + 0.7 * whole) * (0.034 * rise(plate, 0, 0.14) + 0.022 * which + 0.010 * rise(chip, 0, 0.2)) + 0.035 * grain)


def shut_in(paint: Callable[[Place], Coat]) -> Callable[[Place], Coat]:
    """A paint as it looks down in a hole: the deeper, the less light gets there."""

    def own(spots: Place) -> Coat:
        coat = paint(spots)
        return Coat(coat.colour * (1 - 0.62 * rise(-spots.there[:, 2], 0.05, 0.90))[:, None], coat.rough, coat.metal, coat.relief, coat.glow)

    return own


def dug_earth(spots: Place) -> Coat:
    """The wall of a hole dug by hand: black topsoil full of roots, brown earth under it, then stony clay, each cut in strokes of the spade."""
    deep = -spots.there[:, 2] + 0.10 * (cloudy(spots.there * (1, 1, 0.5), 0.25, 611) - 0.5)
    lump, which = pebbles(spots.at, 0.05, 612)
    top, earth, clay = (mix(rgb(dark), rgb(light), 0.5 * which + 0.5 * cloudy(spots.at, 0.10, 613)) for dark, light in (("#15100b", "#2e2217"), ("#2e2116", "#54402b"), ("#463825", "#7a6748")))
    colour = mix(mix(top, earth, rise(deep, 0.13, 0.19)), clay, 0.8 * rise(deep, 0.42, 0.56))
    return Coat(colour, 0.98, 0, 0.010 * lump)


def hollow_mud(spots: Place) -> Coat:
    """The same mud where a hollow goes in, until there is only dark."""
    coat = dead_mud(spots)
    return Coat(mix(coat.colour, DEAD_DEEP * 0.25, rise(spots.own[:, 1], -6.2, -4.4)), 0.95, 0, coat.relief)


def gullet(spots: Place) -> Coat:
    """The way down: wet mud, red on whatever turns to the light far below."""
    coat, deep = dead_mud(spots), spots.own[:, 1]
    lit = rise(deep, -5, 8) * (0.3 + 0.7 * rise(spots.out[:, 1] + 0.5 * (cloudy(spots.own, 0.5, 721) - 0.5), -0.25, 0.75))
    return Coat(mix(coat.colour, BELOW, lit), 0.5, 0, coat.relief, 0.9 * np.sqrt(lit))


def far_glow(spots: Place) -> Coat:
    """What shines at the end of the way down: red smoke, brightest low."""
    there = spots.own
    smoke, middle = cloudy(there * (1, 1, 1.6), 1.3, 731, 4), rise(np.hypot(there[:, 0], there[:, 2]), 3.1, 0.9)
    hot = np.clip(0.55 - 0.16 * there[:, 2] + 1.3 * (smoke - 0.5), 0, 1) * middle
    return Coat(mix(BELOW * 0.3, BELOW_HOT, hot), 1.0, 0, 0, 0.45 + 0.4 * hot)


def taken_skin(spots: Place) -> Coat:
    """Skin the grey of ash, on which the mud has begun to grow and crack."""
    there, mud = spots.own, dead_mud(spots)
    colour = mix(mix(TAKEN, TAKEN_DARK, rise(cloudy(there, 0.6, 741, 4), 0.55, 0.30)), TAKEN_PALE, 0.4 * rise(cloudy(there, 0.35, 742), 0.55, 0.8))
    grown = rise(cloudy(there, 0.75, 743, 4), 0.48, 0.70)
    colour = mix(colour * (0.88 + 0.2 * blotches(there, 0.07, 744))[:, None], mud.colour, 0.8 * grown)
    return Coat(colour, 0.55 + 0.1 * grown, 0, 0.3 * grown * np.asarray(mud.relief))


def gilt(spots: Place) -> Coat:
    """Church gold, rubbed and filthy."""
    dull = rise(cloudy(spots.at, 0.07, 641, 4), 0.40, 0.72)
    return Coat(mix(GILT, GILT_DARK, 0.85 * dull), 0.38 + 0.3 * dull, 0.35 * (1 - dull), 0.002 * blotches(spots.at, 0.02, 642))


def silver(spots: Place) -> Coat:
    dull = rise(cloudy(spots.at, 0.08, 643, 4), 0.42, 0.74)
    return Coat(mix(rgb("#8f8a80"), rgb("#2b2724"), 0.8 * dull), 0.35 + 0.3 * dull, 0.35 * (1 - dull), 0.002 * blotches(spots.at, 0.02, 644))


def bright_iron(spots: Place) -> Coat:
    """Iron beaten clean: pale where the hammer has been, scale left between."""
    scale = rise(cloudy(spots.at, 0.030, 645, 4), 0.50, 0.66)
    return Coat(mix(BEATEN, SCALE, 0.75 * scale), 0.38 + 0.3 * scale, 0.35 * (1 - scale), -0.001 * scale)


def hot_iron(spots: Place) -> Coat:
    """Iron out of the fire: yellow at the middle, where it is beaten, red further out, and dark again where the tongs have cooled it."""
    far = np.linalg.norm(spots.there, axis=-1) + 0.02 * (blotches(spots.at, 0.03, 646) - 0.5)
    heat = rise(far, HOT_AS_FAR, 0.05)
    scale = rise(cloudy(spots.at, 0.028, 647, 4), 0.56, 0.68) * (1 - 0.6 * heat)
    cold = bright_iron(spots)
    colour = mix(mix(cold.colour * 0.6, EMBER_LOW, rise(heat, 0.0, 0.35)), EMBER, 0.62 * rise(heat, 0.45, 1.0))
    return Coat(mix(colour, SCALE, 0.7 * scale), 0.7, 0, -0.001 * scale, 0.75 * rise(heat, 0.05, 0.45) * (1 - 0.8 * scale))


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
        "dead_mud": dead_mud,
        "dug_earth": shut_in(dug_earth),
        "shut_in_soil": shut_in(soil),
        "hollow_mud": hollow_mud,
        "gullet": gullet,
        "far_glow": far_glow,
        "taken_skin": taken_skin,
        "cobbles": cobbles,
        "gilt": gilt,
        "silver": silver,
        "bright_iron": bright_iron,
        "hot_iron": hot_iron,
        "painted_saint": painted_saint,
        "sailcloth": canvas("#8d8068", 11),
        "bandage": linen("#c4b797", 12),
        "blanket": linen("#5b4a3c", 13),
        "red_stripes": striped("#9a2c1c", "#b0a184", 0.42, 14),
        "gold_stripes": striped("#a8762a", "#3a2f2c", 0.42, 16),
        "strap": as_grim(grim.strap),
    }
)
