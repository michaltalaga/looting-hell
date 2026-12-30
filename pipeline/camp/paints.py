"""What only a camp at the gate of Hell is made of, beside the scenery's own surfaces: dried mud and the people in it, the red light below, great masonry, and the dyed cloth of tents."""
from collections.abc import Callable

import numpy as np

from noise import blotches, cloudy, pebbles, strands
from paint import Coat, mix, rgb, rise
from surfaces import EMBER, EMBER_LOW, INK, PAGE, PAGE_DARK, STONE, STONE_DARK, STONE_PALE, SURFACES, WOOD_DARK, WOOD_DEEP, Place, courses, gilt, picture_of, soil, stones

DEAD, DEAD_DARK, DEAD_ASH, DEAD_DEEP = rgb("#37322e"), rgb("#1b1817"), rgb("#5d5750"), rgb("#070605")
BELOW, BELOW_HOT = rgb("#b81a0a"), rgb("#ff3214")
TAKEN, TAKEN_DARK, TAKEN_PALE = rgb("#6b625b"), rgb("#403935"), rgb("#8a7f75")
BEATEN, SCALE = rgb("#77716a"), rgb("#2b2522")
BOLE, BARE = rgb("#5a2a1c"), rgb("#2d2119")
"""The red clay that gold is laid on, and old wood where that is gone too."""
NICHE, NICHE_DARK, CANDLELIGHT = rgb("#2b1512"), rgb("#0f0908"), rgb("#e08a35")
LEATHER, LEATHER_WORN = rgb("#1d1613"), rgb("#4a382b")
CHALKED, CHALK_DUST = rgb("#1b1c1d"), rgb("#8d8f8c")
HOT_AS_FAR = 0.26
"""How far from where it is beaten iron out of the fire still glows, in metres."""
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


def worn_gilt(spots: Place) -> Coat:
    """Carved wood whose gold has been rubbed off by three hundred years of hands: a little of it left along the edges, and in flecks where it lay thickest."""
    gold, fleck = gilt(spots), 0.45 * cloudy(spots.at, 0.11, 661, 4) + 0.55 * strands(spots.at, spots.grain, 0.014, 0.12, 664)
    wood = mix(BARE, WOOD_DARK * 0.8, strands(spots.at, spots.grain, 0.012, 0.16, 662))
    colour = mix(wood, BOLE, 0.45 * rise(cloudy(spots.at, 0.20, 663), 0.45, 0.70))
    kept = np.maximum(rise(fleck + 0.44 * rise(spots.edge, 0.034, 0.006), 0.58, 0.74), 0.35 * rise(fleck, 0.60, 0.66))
    return Coat(mix(colour, gold.colour, 0.9 * kept), 0.8 - 0.25 * kept, 0.2 * kept, 0.0015 * kept)


def carved(paint: Callable[[Place], Coat]) -> Callable[[Place], Coat]:
    """A band of this paint cut into a row of four-lobed openings, each as wide as the band is high."""

    def own(spots: Place) -> Coat:
        coat = paint(spots)
        long, high = 2 * spots.half[:, 0], 2 * spots.half[:, 1]
        count = np.maximum(1, np.round(long / high))
        x = ((spots.own[:, 0] / long + 0.5) * count) % 1 - 0.5
        y = spots.own[:, 1] / high
        lobes = np.stack([np.hypot(x - dx, y - dy) for dx, dy in ((0.17, 0), (-0.17, 0), (0, 0.17), (0, -0.17))], -1).min(-1) - 0.17
        front = spots.out[:, 2] > 0.5
        cut, rim = rise(lobes, 0.025, -0.025) * front, rise(np.abs(lobes - 0.05), 0.045, 0.0) * front
        colour = mix(coat.colour * (0.80 + 0.45 * rim)[:, None], WOOD_DEEP, 0.92 * cut)
        return Coat(colour, coat.rough, np.asarray(coat.metal) * (1 - cut), np.asarray(coat.relief) - 0.018 * cut + 0.008 * rim)

    return own


def niche(spots: Place) -> Coat:
    """The back of a window in an altarpiece: red cloth on boards, black with the smoke of candles."""
    return Coat(mix(NICHE_DARK, NICHE, rise(cloudy(spots.at, 0.16, 664, 4), 0.35, 0.7)), 0.95, 0, 0.002 * blotches(spots.at, 0.02, 665))


def candlelit(spots: Place) -> Coat:
    """The same with candles before it."""
    coat, wide = niche(spots), spots.half[:, 0]
    near = np.exp(-((spots.own[:, 0] / (0.85 * wide)) ** 2) - ((spots.own[:, 1] - 0.18) / (0.95 * wide)) ** 2)
    lit = near * (0.75 + 0.5 * (cloudy(spots.at, 0.09, 666) - 0.5))
    return Coat(mix(coat.colour, CANDLELIGHT, 0.85 * lit), 0.95, 0, coat.relief, 0.55 * lit)


def blistered(paint: Callable[[Place], Coat]) -> Callable[[Place], Coat]:
    """A painted panel that has been too near to a fire: flakes of it are gone, down to the wood."""

    def own(spots: Place) -> Coat:
        coat = paint(spots)
        gone = rise(cloudy(spots.at, 0.13, 667, 4), 0.69, 0.72)
        burnt = 0.75 * rise(cloudy(spots.at, 0.45, 668, 3), 0.56, 0.80)
        return Coat(mix(coat.colour * (1 - burnt)[:, None], WOOD_DEEP, 0.9 * gone), 0.6, 0, np.asarray(coat.relief) - 0.003 * gone)

    return own


def black_leather(spots: Place) -> Coat:
    """A ledger's boards: black, and brown wherever a thumb has been."""
    worn = rise(cloudy(spots.at, 0.10, 681), 0.52, 0.80)
    grain = blotches(spots.at, 0.012, 682)
    return Coat(mix(LEATHER, LEATHER_WORN, 0.8 * worn) * (0.75 + 0.5 * grain)[:, None], 0.62, 0, 0.0008 * grain)


def leaves(spots: Place) -> Coat:
    """The edges of a book's leaves, one over the other."""
    layer = 0.5 + 0.5 * np.sin(spots.own[:, 2] * 2 * np.pi / spots.fine(0.007))
    return Coat(mix(PAGE, PAGE_DARK, 0.25 + 0.45 * layer * cloudy(spots.at, 0.06, 683)), 0.95)


LINES = 7
"""How many names a page of the ledger holds."""


def death_list(spots: Place) -> Coat:
    """A page of names in a careful hand, most of them crossed out: its lines lie one under another down its own x."""
    down, across = (spots.own[:, axis] / (2 * spots.half[:, axis]) for axis in (0, 1))
    line = (down + 0.5) * LINES
    which, within = np.floor(line), line % 1
    reaches = 0.12 + 0.28 * ((which * 0.618) % 1)
    letters = rise(blotches(spots.at * (1, 2.0, 1), 0.012, 684), 0.34, 0.44)
    written = (np.abs(within - 0.5) < 0.20) * letters * (across > -0.40) * (across < reaches)
    struck = (np.abs(within - 0.5 - 0.5 * across) < 0.09) * (across > -0.43) * (across < reaches + 0.04) * ((which * 0.755) % 1 < 0.7)
    paper = mix(PAGE, PAGE_DARK, 0.7 * rise(cloudy(spots.at, 0.09, 685), 0.45, 0.80))
    return Coat(mix(paper, INK, np.maximum(0.8 * written, 0.95 * struck)), 0.95)


def chalked(spots: Place) -> Coat:
    """Boards blackened to be chalked on, grey where many a number has been wiped off."""
    seams = rise(np.abs(((spots.own[:, 0] / 0.27 + 0.5) % 1) - 0.5), 0.030, 0.012)
    wiped = rise(blotches(spots.at * (0.25, 1, 1), 0.05, 686), 0.45, 0.85) * rise(cloudy(spots.at, 0.45, 687), 0.38, 0.62)
    colour = mix(CHALKED * (0.8 + 0.4 * cloudy(spots.at, 0.05, 688))[:, None], CHALK_DUST, 0.30 * wiped)
    return Coat(mix(colour, WOOD_DEEP * 0.5, 0.8 * seams), 0.95, 0, -0.004 * seams)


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
        "chalked": chalked,
        "ledger": black_leather,
        "leaves": leaves,
        "death_list": death_list,
        "bright_iron": bright_iron,
        "hot_iron": hot_iron,
        "painted_saint": painted_saint,
        "worn_gilt": worn_gilt,
        "carved": carved(worn_gilt),
        "carved_gilt": carved(gilt),
        "niche": niche,
        "candlelit": candlelit,
        "wing_of_michael": blistered(picture_of("st-michael.jpg", WOOD_DARK)),
        "wing_of_francis": blistered(picture_of("st-francis.jpg", WOOD_DARK)),
    }
)
