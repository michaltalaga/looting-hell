"""What only Hell is made of: ice, black glass, sulphur, living flesh, shell, comb, lead, ink, hoarded gold."""
from collections.abc import Callable

import numpy as np

from noise import blotches, cloudy, pebbles, random_at, strands
from paint import Coat, mix, rgb, rise
from skins import dirtied
from skins import flesh as bare_skin
from surfaces import EMBER, EMBER_LOW, SHINING, SURFACES, Place, bare_stone, courses, laid_round, linen, stones, wooden

UPWARD = np.array((0, 0, 1), np.float32)
worn_cloth = linen("#ffffff", 15)


def ice(spots: Place) -> Coat:
    """Old ice, dark in its depths, white where it has cracked and along its edges."""
    at = spots.at
    deep = cloudy(at, 0.45, 701, 4)
    cracks = rise(np.abs(cloudy(at * (1, 1, 0.6), 0.34, 702, 4) - 0.5), 1.1 * spots.fine(0.010), 0)
    veil = rise(cloudy(at, 0.16, 703, 4), 0.50, 0.80)
    colour = mix(mix(rgb("#30444f"), rgb("#6f8a92"), rise(deep, 0.30, 0.68)), rgb("#b9c8c8"), 0.55 * veil)
    frosted = np.maximum(rise(spots.edge, spots.fine(0.022), 0), 0.75 * rise(spots.out_there[:, 2], 0.45, 0.85))
    colour = mix(mix(colour, rgb("#d3dcd9"), 0.75 * cracks), rgb("#c3cdca"), 0.7 * frosted)
    return Coat(colour, 0.22 + 0.5 * frosted + 0.2 * veil, 0, 0.010 * deep - 0.004 * cracks)


def snow(spots: Place) -> Coat:
    """Snow that ash falls on."""
    at = spots.there
    crust, drift = cloudy(at, 0.09, 711, 4), cloudy(at, 0.60, 712, 4)
    ash = rise(cloudy(at, 0.22, 713, 4), 0.52, 0.80)
    colour = mix(mix(rgb("#c5c9c7"), rgb("#8d989d"), rise(drift, 0.40, 0.72)), rgb("#59544f"), 0.60 * ash)
    return Coat(colour, 0.92, 0, 0.012 * crust + 0.02 * drift)


def lava_rock(spots: Place) -> Coat:
    """Black crust with fire in the few wide cracks between its plates."""
    plate, which = pebbles(spots.at, 0.34, 721)
    rough = cloudy(spots.at, 0.10, 722, 4)
    open_wide = rise(plate, 0.16, 0.03) * rise(cloudy(spots.at, 0.55, 723), 0.40, 0.56)
    colour = mix(rgb("#1b1716"), rgb("#4a423d"), rise(rough, 0.35, 0.80)) * (0.7 + 0.5 * which)[:, None]
    hot = mix(EMBER_LOW, EMBER, rise(open_wide, 0.5, 1.0))
    return Coat(mix(colour, hot, open_wide), 0.92, 0, 0.030 * rise(plate, 0, 0.35) + 0.010 * rough, 0.95 * open_wide)


def lava(spots: Place) -> Coat:
    """Molten rock, a skin of slag drifting on it."""
    plate, which = pebbles(spots.at, 0.30, 725)
    skin = rise(plate, 0.10, 0.26) * rise(cloudy(spots.at, 0.50, 726) + 0.25 * (which - 0.5), 0.42, 0.56)
    heat = cloudy(spots.at, 0.24, 727, 4)
    hot = mix(EMBER_LOW, EMBER, rise(heat, 0.32, 0.66))
    return Coat(mix(hot, rgb("#241310") * (0.7 + 0.8 * which)[:, None], 0.92 * skin), 0.8, 0, 0.014 * skin, 0.95 * (1 - 0.95 * skin))


def obsidian(spots: Place) -> Coat:
    """Black glass, broken in shells, its edges keen and pale."""
    shell = cloudy(spots.at, 0.45, 731, 2)
    waves = 0.5 + 0.5 * np.sin(shell * 2 * np.pi * 5)
    keen = rise(spots.edge, spots.fine(0.012), 0)
    colour = mix(mix(rgb("#0d0b10"), rgb("#2b2633"), 0.35 * waves), rgb("#8b8597"), 0.65 * keen)
    return Coat(colour, 0.16 + 0.25 * keen, 0, 0.004 * waves)


def sulphur(spots: Place) -> Coat:
    crust, grain = cloudy(spots.at, 0.13, 741, 4), blotches(spots.at, spots.fine(0.025), 742)
    colour = mix(mix(rgb("#94792a"), rgb("#6b5420"), rise(crust, 0.62, 0.25)), rgb("#bba955"), 0.5 * rise(crust, 0.50, 0.85)) * (0.80 + 0.35 * grain)[:, None]
    pale = rise(spots.edge, spots.fine(0.016), 0)
    return Coat(mix(colour, rgb("#d6c987"), 0.5 * pale), 0.62, 0, 0.008 * crust + 0.003 * grain)


def flesh(spots: Place) -> Coat:
    """Living meat with no skin on it, wet, veins standing out."""
    at = spots.at
    fibres = strands(at, spots.grain, spots.fine(0.014), 0.22, 751)
    veins = rise(np.abs(cloudy(at, 0.24, 752, 4) - 0.5), 1.3 * spots.fine(0.010), 0)
    pale = rise(cloudy(at, 0.30, 753, 4), 0.50, 0.76)
    colour = mix(mix(rgb("#4d1512"), rgb("#8c3228"), 0.35 + 0.6 * fibres), rgb("#ad6e5c"), 0.6 * pale)
    return Coat(mix(colour, rgb("#2a0a10"), 0.75 * veins), 0.34, 0, 0.004 * fibres + 0.007 * veins)


def dead_skin(spots: Place) -> Coat:
    """The skin of somebody long under water or long dead: grey, bruised, its veins black."""
    at = spots.at
    bruised = rise(cloudy(at, 0.26, 761, 4), 0.48, 0.74)
    veins = rise(np.abs(cloudy(at, 0.20, 762, 4) - 0.5), 0.8 * spots.fine(0.008), 0)
    red = rise(cloudy(at, 0.15, 763), 0.60, 0.76)
    colour = mix(mix(mix(rgb("#9c8e78"), rgb("#6a6a5e"), cloudy(at, 0.40, 764)), rgb("#4b3f47"), 0.65 * bruised), rgb("#7a3b30"), 0.40 * red)
    return Coat(mix(colour, rgb("#2f2a2e"), 0.45 * veins), 0.62, 0, 0.003 * cloudy(at, 0.05, 765))


def live_skin(spots: Place) -> Coat:
    """The skin of somebody well enough, only pale and unwashed."""
    return Coat(dirtied(bare_skin(spots.at), spots.at, 0.12) * 0.80, 0.62, 0, 0.002 * cloudy(spots.at, 0.02, 768))


def quilt(spots: Place) -> Coat:
    """A quilt of square patches out of worn-out clothes, yellow by turns with whatever else there was, stitched along every seam."""
    side = 0.115
    place = np.stack([spots.at[:, 0] + 0.5 * side, spots.at[:, 2]], -1) / side
    patch, within = np.floor(place), place - np.floor(place)
    seam = rise(np.minimum(within, 1 - within).min(-1) * side, spots.fine(0.007), 0)
    others = np.stack([rgb("#8d3a2c"), rgb("#6f7358"), rgb("#a99a7c")])[(patch[:, 0] * 2 + patch[:, 1]).astype(np.int64) % 3]
    dye = np.where((patch.sum(-1) % 2 == 0)[:, None], rgb("#a88b36"), others)
    coat = worn_cloth(spots)
    return Coat(mix(coat.colour * dye * 1.05, rgb("#2b2119"), 0.7 * seam), 0.96, 0, coat.relief - 0.006 * seam)


def chitin(spots: Place) -> Coat:
    """An insect's shell, black and brown, with a rotten shine on it."""
    grown = strands(spots.at, spots.grain, spots.fine(0.020), 0.5, 771)
    sheen = rise(cloudy(spots.at, 0.35, 772), 0.44, 0.70)
    colour = mix(mix(rgb("#17110d"), rgb("#4a2f1c"), 0.6 * grown), rgb("#2f3a24"), 0.5 * sheen)
    return Coat(mix(colour, rgb("#7d5f3d"), 0.5 * rise(spots.edge, spots.fine(0.012), 0)), 0.30, 0, 0.004 * grown)


def comb(spots: Place) -> Coat:
    """Wax cells, some capped, some with something dark in them."""
    side = max(0.115, 5 * spots.texel)
    x, y = spots.own[:, 0] / side, spots.own[:, 1] / (side * 0.866)
    row = np.round(y)
    found = []
    # The nearest of the middles of three rows is the cell a spot is in.
    for step in (-1, 0, 1):
        there = row + step
        shift = 0.5 * (np.mod(there, 2))
        column = np.round(x - shift)
        found.append((np.hypot(x - shift - column, (y - there) * 0.866), column, there))
    reach = np.stack([each[0] for each in found], -1)
    nearest = reach.argmin(-1)
    away = reach.min(-1)
    column, there = (np.take_along_axis(np.stack([each[index] for each in found], -1), nearest[:, None], -1)[:, 0] for index in (1, 2))
    which = random_at(np.stack([column, there, spots.seed], -1), 781)
    wall = rise(away, 0.36, 0.45)
    capped = which > 0.62
    dirt = cloudy(spots.at, 0.20, 782, 4)
    wax = mix(rgb("#8c6526"), rgb("#4b3213"), rise(dirt, 0.40, 0.75))
    inside = np.where(capped[:, None], wax * 0.8, mix(rgb("#2a1708"), rgb("#120a06"), which))
    return Coat(mix(inside, wax * 1.15, wall), 0.55, 0, np.where(capped, 0.012, 0.0) + 0.022 * wall)


def clods(light: str, dark: str, size: float, straw: str) -> Callable[[Place], Coat]:
    """Something laid down in lumps and dried, bits of straw and bone in it."""

    def coat(spots: Place) -> Coat:
        lump, which = pebbles(spots.there, size, 791)
        dry, bits = cloudy(spots.there, 0.35, 792, 4), blotches(spots.there * (1.0, 1.0, 3.5), 0.05, 793)
        colour = mix(mix(rgb(dark), rgb(light), rise(dry, 0.28, 0.72)) * (0.72 + 0.5 * which)[:, None], rgb(straw), 0.55 * rise(bits, 0.80, 0.90))
        crack = rise(lump, 0.22, 0.0)
        return Coat(mix(colour, rgb(dark) * 0.45, 0.8 * crack), 0.93, 0, 0.020 * rise(lump, 0.0, 0.5))

    return coat


def beeswax(spots: Place) -> Coat:
    """Old wax, brown where it is thick."""
    thick, crust = cloudy(spots.at, 0.15, 785, 4), cloudy(spots.at, 0.045, 786, 3)
    colour = mix(mix(rgb("#8f6828"), rgb("#4d3213"), rise(thick, 0.32, 0.72)), rgb("#c39a4c"), 0.55 * rise(spots.edge, spots.fine(0.012), 0))
    return Coat(colour * (0.85 + 0.3 * crust)[:, None], 0.50, 0, 0.006 * crust)


def plague_fur(spots: Place) -> Coat:
    """A rat's coat, greasy and matted into tufts, sores where it has fallen out."""
    tufts, sore = cloudy(spots.there * (3.2, 1.0, 3.2), 0.075, 794, 4), blotches(spots.there, 0.10, 795)
    shade = cloudy(spots.there, 0.30, 796, 3)
    colour = mix(mix(rgb("#4b4037"), rgb("#1c1714"), rise(tufts, 0.34, 0.66)), rgb("#6d5c49"), 0.45 * rise(shade, 0.52, 0.78))
    return Coat(mix(colour, rgb("#7a3a34"), 0.8 * rise(sore, 0.86, 0.94)), 0.88, 0, 0.010 * tufts)


def slime(spots: Place) -> Coat:
    """What a grub lies in: thick, wet, yellow, bubbles in it."""
    clots, bubble = cloudy(spots.there, 0.26, 787, 4), pebbles(spots.there, 0.07, 788)[0]
    colour = mix(rgb("#6a5a26"), rgb("#2d2611"), rise(clots, 0.30, 0.68))
    return Coat(mix(colour, rgb("#8f8449"), 0.35 * rise(bubble, 0.25, 0.05)), 0.22, 0, 0.006 * rise(bubble, 0.0, 0.4))


def fly_wing(spots: Place) -> Coat:
    """A dirty film between dark veins."""
    cell, which = pebbles(spots.own * (1, 1.7, 0), 0.20, 789)
    vein = rise(cell, 0.14, 0.04)
    film = mix(rgb("#6d6a62"), rgb("#3f4440"), cloudy(spots.at, 0.20, 790)) * (0.85 + 0.3 * which)[:, None]
    return Coat(mix(film, rgb("#17120f"), vein), 0.24 + 0.4 * vein, 0, 0.004 * vein)


def crab(spots: Place) -> Coat:
    """A crab's shell, dull red over black, pitted."""
    pits = rise(blotches(spots.at, spots.fine(0.020), 775), 0.62, 0.82)
    dark = rise(cloudy(spots.at, 0.12, 776, 4), 0.42, 0.72)
    return Coat(mix(mix(rgb("#84301c"), rgb("#35120d"), dark), rgb("#b98a62"), 0.45 * pits), 0.42, 0, 0.004 * pits)


def painted_skin(spots: Place) -> Coat:
    """A carved woman's painted skin, peeled down to grey wood by the sea."""
    bare = rise(cloudy(spots.at, 0.10, 777, 4) + 0.10 * (strands(spots.at, spots.grain, spots.fine(0.015), 0.2, 778) - 0.5), 0.52, 0.58)
    fibres = strands(spots.at, spots.grain, spots.fine(0.008), 0.15, 779)
    paint = mix(rgb("#b08f74"), rgb("#7a5f50"), cloudy(spots.at, 0.20, 780))
    return Coat(mix(paint, mix(rgb("#3b3128"), rgb("#7a6c5a"), fibres), bare), 0.75, 0, 0.004 * (1 - bare) + 0.002 * fibres)


def lead(spots: Place) -> Coat:
    dull = cloudy(spots.at, 0.16, 791, 4)
    dents = blotches(spots.at, 0.06, 792)
    rubbed = rise(spots.edge, spots.fine(0.014), 0)
    colour = mix(mix(rgb("#4b4d52"), rgb("#2a2b30"), rise(dull, 0.36, 0.70)), rgb("#8d8f92"), 0.6 * rubbed)
    return Coat(mix(colour, rgb("#77756c"), 0.35 * rise(dull, 0.62, 0.80)), 0.55, 0.15, 0.004 * dents)


def ink(spots: Place) -> Coat:
    return Coat(mix(rgb("#08070b"), rgb("#1d1a26"), cloudy(spots.at, 0.20, 801)), 0.14, 0, 0.002 * cloudy(spots.at, 0.07, 802))


def scales(spots: Place) -> Coat:
    """Fish skin, slimy, each scale over the next."""
    side = max(0.050, 3 * spots.texel)
    along, across = spots.own[:, 0] / side, spots.own[:, 1] / side
    row = np.floor(along)
    across = across + 0.5 * np.mod(row, 2)
    within = np.hypot(along - row, across - np.floor(across) - 0.5)
    rim = rise(np.abs(within - 0.62), 0.16, 0.02)
    which = random_at(np.stack([row, np.floor(across), spots.seed], -1), 811)
    slime = rise(cloudy(spots.at, 0.22, 812), 0.45, 0.72)
    colour = mix(mix(rgb("#3c4a42"), rgb("#6d7a68"), which), rgb("#2a2f22"), 0.6 * slime)
    return Coat(mix(colour, rgb("#141a16"), 0.7 * rim), 0.30, 0, 0.006 * (1 - rim) * (along - row))


def cap_of(skin: str, rotten: str, wart: str) -> Callable[[Place], Coat]:
    """A cap grown in the dark: slimy, rotting, warts on it."""

    def paint(spots: Place) -> Coat:
        warts = rise(blotches(spots.at, max(0.045, 2.5 * spots.texel), 821), 0.62, 0.80)
        rot = rise(cloudy(spots.at, 0.24, 822, 4), 0.45, 0.75)
        colour = mix(mix(rgb(skin), rgb(rotten), rot), rgb(wart), 0.75 * warts)
        return Coat(colour, 0.50, 0, 0.010 * warts)

    return paint


def cactus(spots: Place) -> Coat:
    """A thick green hide in folds, scarred brown, pale where thorns grow."""
    folds = strands(spots.at, spots.grain, max(0.055, 3 * spots.texel), 0.9, 825)
    scarred = rise(cloudy(spots.at, 0.20, 826, 4), 0.50, 0.74)
    colour = mix(mix(rgb("#1f2a18"), rgb("#4a5a34"), rise(folds, 0.25, 0.80)), rgb("#4d3b26"), 0.7 * scarred)
    return Coat(colour, 0.75, 0, 0.016 * folds)


def web(spots: Place) -> Coat:
    threads = strands(spots.at, spots.grain, spots.fine(0.012), 0.6, 831)
    return Coat(mix(rgb("#5d574e"), rgb("#b4aea0"), rise(threads, 0.35, 0.80)), 0.85, 0, 0.003 * threads)


def sand(spots: Place) -> Coat:
    """Sand the wind has laid in ripples, scorched dark where fire fell on it."""
    at = spots.there
    ripple = 0.5 + 0.5 * np.sin((at[:, 0] * 0.35 + at[:, 1] + 0.30 * cloudy(at, 0.9, 841, 2)) * 2 * np.pi / 0.17)
    burnt = rise(cloudy(at, 0.55, 842, 4), 0.55, 0.78)
    colour = mix(mix(rgb("#7a5a3a"), rgb("#a37e52"), 0.25 + 0.6 * ripple), rgb("#33241b"), 0.75 * burnt)
    return Coat(colour * (0.85 + 0.3 * cloudy(at, 0.05, 843))[:, None], 0.98, 0, 0.012 * ripple)


def mud(spots: Place) -> Coat:
    wet = rise(cloudy(spots.there, 0.40, 851, 4), 0.42, 0.68)
    lump = cloudy(spots.there, 0.12, 852, 4)
    return Coat(mix(rgb("#3b2f22"), rgb("#17120d"), 0.3 * lump + 0.7 * wet), 0.85 - 0.5 * wet, 0, 0.016 * lump)


def book_cover(spots: Place) -> Coat:
    """Leather of some beast, or of somebody, rubbed at its edges, a blind frame pressed into it."""
    own, half = np.abs(spots.own), spots.half
    frame = rise(np.abs(np.minimum(half[:, 0] - own[:, 0], half[:, 1] - own[:, 1]) - 0.22 * np.minimum(half[:, 0], half[:, 1])), 0.012, 0.004)
    dye = random_at(np.stack([spots.seed, spots.seed * 3 + 1, spots.seed * 5], -1), 861)
    base = np.where((dye < 0.4)[:, None], rgb("#4a1c14"), np.where((dye < 0.7)[:, None], rgb("#3a2a1c"), rgb("#2a2c24")))
    worn = cloudy(spots.at, 0.10, 862, 4)
    colour = mix(base * (0.65 + 0.7 * worn)[:, None], rgb("#8a6f4c"), 0.55 * rise(spots.edge, spots.fine(0.014), 0))
    return Coat(mix(colour, rgb("#a1762a"), 0.45 * frame), 0.62, 0, 0.002 * worn - 0.003 * frame)


def pages(spots: Place) -> Coat:
    """A book's leaves seen from their edges."""
    leaves = 0.5 + 0.5 * np.sin(spots.own[:, 2] * 2 * np.pi / spots.fine(0.012) + 3 * cloudy(spots.at, 0.10, 871))
    flat = rise(np.abs(spots.out[:, 2]), 0.6, 0.8)
    stained = cloudy(spots.at, 0.12, 872, 4)
    colour = mix(rgb("#a8946b"), rgb("#4d3c26"), 0.55 * leaves * (1 - flat) + 0.5 * rise(stained, 0.50, 0.80))
    line = rise(0.5 + 0.5 * np.sin(spots.own[:, 0] * 2 * np.pi / spots.fine(0.034)), 0.55, 0.85) * rise(blotches(spots.at * (1, 2.2, 1), 0.030, 873), 0.36, 0.46)
    written = line * flat * (np.abs(spots.own[:, 1]) < 0.75 * spots.half[:, 1]) * (np.abs(spots.own[:, 0]) < 0.8 * spots.half[:, 0])
    return Coat(mix(colour, rgb("#1f1610"), 0.8 * written), 0.92, 0, 0.002 * leaves * (1 - flat))


def aged(pale: str, stained: str, deep: str, seams: float) -> Callable[[Place], Coat]:
    """What was once white, bone or shell, on something as large as a house: soiled from below, dark where rain ran, split by few long cracks."""

    def paint(spots: Place) -> Coat:
        at, there = spots.at, spots.there
        soiled = rise(cloudy(at, 0.55, 901, 4) + 0.22 * rise(there[:, 2], 1.0, 0.0), 0.46, 0.80)
        ran = rise(cloudy(there * np.array((1.0, 1.0, 0.14), np.float32), 0.10, 902, 4), 0.56, 0.74)
        crack = rise(np.abs(cloudy(at, 0.62, 903, 4) - 0.5), spots.fine(0.0045), 0.001) * rise(cloudy(at, 0.9, 904), 0.44, 0.56) * seams
        grain = cloudy(at, spots.fine(0.03), 905, 3)
        colour = mix(mix(rgb(pale), rgb(stained), 0.80 * soiled), rgb(stained), 0.45 * ran) * (0.86 + 0.24 * grain)[:, None]
        return Coat(mix(colour, rgb(deep), 0.85 * crack), 0.78, 0, 0.006 * grain - 0.010 * crack)

    return paint


def hellhide(spots: Place) -> Coat:
    """The hide of something that lives in fire: thick, dark red, split into plates like dried mud, sooty in its folds."""
    plate, which = pebbles(spots.at, 0.26, 911)
    folds = cloudy(spots.at, 0.45, 912, 4)
    split = rise(plate, 0.085, 0.01)
    worn = rise(spots.edge, spots.fine(0.02), 0)
    colour = mix(rgb("#5a1a14"), rgb("#2a0f0e"), rise(folds, 0.40, 0.72)) * (0.80 + 0.35 * which)[:, None]
    colour = mix(mix(colour, rgb("#8a3a28"), 0.45 * worn), rgb("#120807"), 0.80 * split)
    return Coat(colour, 0.62, 0, 0.012 * rise(plate, 0, 0.22) + 0.004 * folds)


def blocks(tint: tuple[float, float, float], wide: float, high: float, glows: float = 0.0, rounded: bool = False) -> Callable[[Place], Coat]:
    """A wall of blocks this large and of this hue beside plain stone, laid round an upright axis where it is `rounded`; between some of them fire shows, as far as it `glows`."""
    hue = np.array(tint, np.float32)

    def paint(spots: Place) -> Coat:
        ends, tops = np.abs(spots.out[:, 0]) > 0.7, np.abs(spots.out[:, 1]) > 0.7
        across, up = laid_round(spots) if rounded else (np.where(ends, spots.own[:, 2], spots.own[:, 0]), np.where(tops, spots.own[:, 2], spots.own[:, 1]))
        away, which = courses(across, up, spots, wide, high)
        coat = stones(spots, away, which, max(0.018, spots.texel))
        lit = glows * rise(away, 1.5 * spots.fine(0.016), 0.4 * spots.fine(0.016)) * rise(cloudy(spots.there, 0.50, 881), 0.50, 0.64)
        return Coat(mix(coat.colour * hue, mix(EMBER_LOW, EMBER, 0.4 * lit), lit), 0.92, 0, coat.relief, lit)

    return paint


def old_gold(spots: Place) -> Coat:
    """Gold on something large: dull and brown wherever no hand rubs it, bright along its edges alone."""
    at = spots.at
    dirt, wear = cloudy(at, 0.30, 881, 4), cloudy(at, 0.07, 882, 3)
    dull = rise(dirt + 0.25 * (wear - 0.5), 0.30, 0.66)
    keen = rise(spots.edge, spots.fine(0.014), 0)
    colour = mix(mix(rgb("#a67a2e"), rgb("#5a3d18"), dull), rgb("#d3aa55"), 0.7 * keen)
    return Coat(colour, 0.42 + 0.25 * dull, 0.30 * (1 - 0.8 * dull), 0.003 * wear)


def old_bronze(spots: Place) -> Coat:
    """Bronze on something large: brown, nearly black in places, verdigris run down it."""
    at = spots.there
    dirt, run = cloudy(at, 0.28, 885, 4), cloudy(at * (1, 1, 0.22), 0.055, 886, 4)
    keen = rise(spots.edge, spots.fine(0.014), 0)
    colour = mix(mix(rgb("#7a5a30"), rgb("#33241a"), rise(dirt, 0.30, 0.68)), rgb("#b98f4e"), 0.6 * keen)
    green = rise(run, 0.52, 0.72) * rise(dirt, 0.34, 0.60)
    return Coat(mix(colour, rgb("#4c7263"), 0.75 * green), 0.48 + 0.35 * green, 0.28 * (1 - green) * (1 - 0.6 * rise(dirt, 0.3, 0.7)), 0.003 * run)


def black_iron(spots: Place) -> Coat:
    """Iron black from the fire, oiled, bare where it is struck or handled, rust only in its corners."""
    at = spots.at
    scale, rust = blotches(at, 0.05, 895), rise(cloudy(at, 0.16, 896, 4), 0.58, 0.80)
    keen = rise(spots.edge, spots.fine(0.012), 0)
    colour = mix(mix(rgb("#2b2a2c"), rgb("#171617"), scale), rgb("#4a2a1a"), 0.7 * rust)
    return Coat(mix(colour, rgb("#8d8b88"), 0.7 * keen), 0.46 + 0.35 * rust, 0.32 * (1 - rust), 0.003 * scale)


def hoard(spots: Place) -> Coat:
    """A drift of coins, each lying its own way, silver among the gold."""
    rim, which = pebbles(spots.there * (1, 1, 1.7), 0.062, 888)
    tone = np.modf(which * 7.3)[0]
    coin = mix(rgb("#b98a34"), rgb("#7d5620"), rise(tone, 0.25, 0.85))
    coin = mix(coin, rgb("#a9a59b"), 1.0 * (which > 0.90)) * (0.72 + 0.55 * tone)[:, None]
    face = rise(rim, 0.05, 0.22)
    ridge = rise(np.abs(rim - 0.30), 0.10, 0.02)
    return Coat(mix(rgb("#1d120a"), mix(coin, coin * 1.35, 0.5 * ridge), face), 0.40 + 0.3 * (1 - face), 0.30 * face, 0.010 * face + 0.003 * ridge)


def larva(spots: Place) -> Coat:
    """The skin of something that has never seen light: pale, damp, what it ate dark within."""
    at = spots.at
    within, veins = cloudy(at, 0.16, 891, 4), rise(np.abs(cloudy(at, 0.11, 892, 4) - 0.5), 1.3 * spots.fine(0.006), 0)
    colour = mix(mix(rgb("#b7a887"), rgb("#7c6547"), rise(within, 0.42, 0.74)), rgb("#8a4a3c"), 0.55 * veins)
    return Coat(colour, 0.34 + 0.2 * within, 0, 0.006 * within)


SURFACES.update(
    {
        "ice": ice,
        "snow": snow,
        "lava": lava,
        "lava_rock": lava_rock,
        "basalt": bare_stone(rgb("#3d3a3c"), rgb("#1c1a1c"), rgb("#6d686a"), rgb("#080707"), 0.0),
        "obsidian": obsidian,
        "sulphur": sulphur,
        "flesh": flesh,
        "dead_skin": dead_skin,
        "live_skin": live_skin,
        "quilt": quilt,
        "chitin": chitin,
        "crab": crab,
        "painted_skin": painted_skin,
        "comb": comb,
        "lead": lead,
        "ink": ink,
        "scales": scales,
        "fungus": cap_of("#7d6d45", "#423626", "#b9ad84"),
        "violet_cap": cap_of("#4d3150", "#23161f", "#6b4a63"),
        "cactus": cactus,
        "web": web,
        "beeswax": beeswax,
        "hive_earth": clods("#7a6147", "#3b2b1f", 0.17, "#a08a62"),
        "dung": clods("#4d3a26", "#22180f", 0.13, "#8e7a4c"),
        "plague_fur": plague_fur,
        "slime": slime,
        "fly_wing": fly_wing,
        "larva": larva,
        "old_gold": old_gold,
        "old_bronze": old_bronze,
        "hoard": hoard,
        "black_iron": black_iron,
        "sand": sand,
        "mud": mud,
        "book_cover": book_cover,
        "pages": pages,
        "marble": bare_stone(rgb("#8f887b"), rgb("#5b554d"), rgb("#b9b2a2"), rgb("#2a2622"), 0.12, 1.6),
        "black_marble": bare_stone(rgb("#2a272c"), rgb("#131115"), rgb("#5d5660"), rgb("#060507"), 0.0, 1.4),
        "sandstone": bare_stone(rgb("#7d6144"), rgb("#453222"), rgb("#a98a63"), rgb("#1f150e"), 0.0, 1.5),
        "cave_stone": bare_stone(rgb("#54423c"), rgb("#2a1f1c"), rgb("#7f6a60"), rgb("#0e0908"), 0.0, 1.5),
        "lime": bare_stone(rgb("#aaa595"), rgb("#7b7566"), rgb("#c6c1b2"), rgb("#4a4438"), 0.0),
        "gold_ore": bare_stone(rgb("#a5792b"), rgb("#5d3d14"), rgb("#d0a24a"), rgb("#2b1a0a"), 0.0, 0.7),
        "great_bone": aged("#b3a583", "#6d5a3c", "#1f160d", 1.0),
        "eggshell": aged("#b9ad92", "#7c6a4c", "#1d1510", 1.0),
        "hellhide": hellhide,
        "sand_blocks": blocks((1.12, 0.94, 0.74), 0.46, 0.30),
        "dis_blocks": blocks((1.02, 0.52, 0.44), 0.40, 0.26, 0.9),
        "dis_brick": blocks((1.05, 0.56, 0.46), 0.26, 0.12),
        "dis_round": blocks((1.05, 0.56, 0.46), 0.30, 0.15, rounded=True),
        "dis_round_blocks": blocks((1.02, 0.52, 0.44), 0.44, 0.28, 0.9, rounded=True),
        "hell_blocks": blocks((0.70, 0.65, 0.61), 0.50, 0.30),
        "marsh_wood": wooden(rgb("#4d4634"), rgb("#201d15"), rgb("#7a7458"), 0.25),
        "red_boards": wooden(rgb("#6a2219"), rgb("#2c0f0c"), rgb("#8d7a60"), 0.20),
        "weed": linen("#4b5426", 24),
        "wine_cloth": linen("#5d1a24", 21),
        "plague_cloth": linen("#a08a3a", 22),
        "violet_cloth": linen("#4a3350", 23),
    }
)
SHINING.update({"lava", "lava_rock", "dis_blocks", "dis_round_blocks"})
