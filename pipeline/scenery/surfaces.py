"""What a grim prop is made of: rotten wood, cracked plaster, mossy stone, rust, thatch and bark, painted from each part's own place, so that grain runs along every plank and no two are alike."""
from collections.abc import Callable
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import bpy
import numpy as np

import grim
from noise import blotches, cloudy, pebbles, random_at, strands
from paint import Coat, Spots, mix, rgb, rise

PICTURES = Path(__file__).parent.parent / "sources" / "pictures"
UPWARD = np.array((0, 0, 1), np.float32)
STRIP = 0.62
"""How wide the strips are that a tent is sewn from, in metres."""


@dataclass
class Place(Spots):
    """Spots of a prop's parts. `at`, `out` and `grain` are on each part's own axes, `at` moved apart from part to part, so that patterns differ."""

    own: np.ndarray
    """Where they are on their part's own axes, its middle at 0."""
    there: np.ndarray
    """Where they stand in the prop."""
    out_there: np.ndarray
    half: np.ndarray
    """Half the part's size along its own axes."""
    seed: np.ndarray
    texel: float
    """How far apart the pictures' points lie, in metres: what is finer than that can't be seen."""

    def those(self, kept: np.ndarray) -> "Place":
        return Place(self.at[kept], self.out[kept], self.grain[kept], self.own[kept], self.there[kept], self.out_there[kept], self.half[kept], self.seed[kept], self.texel)

    def fine(self, width: float) -> float:
        """This width, or the least that shows."""
        return max(width, 1.7 * self.texel)

    @property
    def edge(self) -> np.ndarray:
        """How far each spot is from the nearest edge of its part."""
        return np.sort(self.half - np.abs(self.own), axis=-1)[:, 1]

    @property
    def tone(self) -> np.ndarray:
        """A number of each part's own, from 0 to 1."""
        return random_at(np.stack([self.seed, self.seed * 3 + 1, self.seed * 7 + 2], -1), 9)


GREY, PALE = rgb("#81766a"), rgb("#a89678")
WOOD, WOOD_DARK, WOOD_DEEP = rgb("#6e553c"), rgb("#3a2a1e"), rgb("#140e0a")
CHAR, ASH = rgb("#15110f"), rgb("#5b5552")
LIME, LIME_DIRTY, LIME_DARK, CLAY = rgb("#a89c84"), rgb("#75684f"), rgb("#3d3429"), rgb("#5c4530")
STONE, STONE_DARK, STONE_PALE, MORTAR = rgb("#756e65"), rgb("#3c3733"), rgb("#9d9487"), rgb("#231d19")
MOSS, MOSS_DARK = rgb("#4c4d24"), rgb("#262813")
STRAW, STRAW_ROTTEN, STRAW_PALE = rgb("#806a42"), rgb("#3b2f20"), rgb("#ab9462")
BARK, BARK_DEEP, BARK_PALE = rgb("#55483c"), rgb("#17110d"), rgb("#8b7c6a")
SLATE, SLATE_DARK, SLATE_PALE = rgb("#4d4a51"), rgb("#232126"), rgb("#76717a")
GILT, GILT_DARK = rgb("#c08a2e"), rgb("#4a2f10")
SILVER, SILVER_DARK = rgb("#8b8982"), rgb("#2c2a27")
PAGE, PAGE_DARK, INK, SEAL = rgb("#b9a479"), rgb("#6b5433"), rgb("#1f1610"), rgb("#6d120c")
EMBER, EMBER_LOW = rgb("#ffb04a"), rgb("#d8420e")
MEAT, MEAT_DARK, FAT = rgb("#7d2219"), rgb("#3a0d0a"), rgb("#c2a183")
LEAF, LEAF_DARK, LEAF_DEAD = rgb("#3a3a1c"), rgb("#16160c"), rgb("#5f4322")


def wooden(base: np.ndarray, dark: np.ndarray, worn: np.ndarray, grey: float) -> Callable[[Place], Coat]:
    """Split, weathered wood: darker planks and lighter ones, worn pale along its edges."""

    def paint(spots: Place) -> Coat:
        at, tone = spots.at, spots.tone
        rings = strands(at, spots.grain, spots.fine(0.006), 0.16, 63)
        broad = strands(at, spots.grain, spots.fine(0.022), 0.5, 65)
        splits = rise(strands(at, spots.grain, spots.fine(0.0045), 0.14, 64), 0.76, 0.90)
        greyed = grey * rise(cloudy(at, 0.30, 66) + 0.5 * (tone - 0.5), 0.35, 0.70)
        colour = mix(mix(dark, base, 0.25 + 0.9 * broad), GREY, greyed)
        colour = colour * (0.62 + 0.45 * tone + 0.34 * (rings - 0.5))[:, None]
        rubbed = rise(spots.edge + 0.030 * (cloudy(at * (0.35, 1, 1), 0.035, 67) - 0.5), spots.fine(0.012), 0.0)
        colour = mix(colour, worn, 0.62 * rubbed)
        sawn = rise(np.abs(spots.out[:, 0]), 0.6, 0.8)
        round_it = 0.5 + 0.5 * np.sin(np.hypot(at[:, 1], at[:, 2]) * 2 * np.pi / spots.fine(0.022))
        colour = mix(colour, mix(dark, base, round_it) * 0.8, 0.8 * sawn)
        return Coat(mix(colour, WOOD_DEEP, 0.85 * splits), 0.86 - 0.12 * rubbed, 0, 0.0028 * rings + 0.0040 * broad - 0.0060 * splits)

    return paint


def charred(spots: Place) -> Coat:
    """Burnt wood, cracked into scales, with ash on it."""
    at = spots.at
    scale, which = pebbles(at * (0.55, 1, 1), 0.055, 71)
    cracks = rise(scale, 0.30, 0.05)
    ash = rise(cloudy(at, 0.09, 72), 0.55, 0.78)
    colour = mix(CHAR * (0.7 + 0.9 * which)[:, None], ASH, 0.55 * ash)
    rubbed = rise(spots.edge, spots.fine(0.010), 0.0)
    return Coat(mix(mix(colour, ASH, 0.35 * rubbed), WOOD_DEEP * 0.4, cracks), 0.80 - 0.25 * which, 0, 0.0050 * rise(scale, 0, 0.6))


def plaster(spots: Place) -> Coat:
    """Lime plaster, streaked by rain, cracked, and fallen off in places down to clay and laths."""
    at, there = spots.at, spots.there
    aged = cloudy(at, 0.55, 101, 4)
    colour = mix(mix(LIME, LIME_DIRTY, rise(aged, 0.34, 0.66)), LIME_DARK, 0.6 * rise(cloudy(at, 0.22, 102, 4), 0.55, 0.80))
    streaks = strands(there, np.broadcast_to(UPWARD, there.shape), spots.fine(0.035), 0.7, 103)
    colour = mix(colour, LIME_DARK, 0.62 * rise(streaks, 0.52, 0.86))
    cracks = rise(np.abs(cloudy(at, 0.42, 104, 4) - 0.5), 0.6 * spots.fine(0.010), 0.0)
    bare = cloudy(at, 0.62, 105, 4) + 0.10 * (blotches(at, 0.05, 106) - 0.5)
    fallen = rise(bare, 0.590, 0.605)
    lip = rise(np.abs(bare - 0.585), 0.022, 0.0)
    laths = 0.5 + 0.5 * np.sin(there[:, 2] * 2 * np.pi / 0.085 + 2.5 * cloudy(there, 0.4, 107))
    under = mix(mix(CLAY, WOOD_DARK, rise(laths, 0.45, 0.75)), WOOD_DEEP, 0.5 * cloudy(at, 0.05, 108))
    colour = mix(mix(colour, WOOD_DEEP, 0.75 * cracks), LIME * 1.08, 0.35 * lip * (1 - fallen))
    relief = 0.0035 * cloudy(at, 0.06, 109) - 0.006 * cracks
    return Coat(mix(colour, under, fallen), 0.95, 0, np.where(fallen > 0.5, -0.022 + 0.012 * laths, relief))


def courses(across: np.ndarray, up: np.ndarray, spots: Place, wide: float, high: float) -> tuple[np.ndarray, np.ndarray]:
    """Rough stones laid in rows: how far each spot is from its stone's edge, in metres, and a number for each stone."""
    wander = np.stack([across, up, spots.seed.astype(np.float32)], -1)
    across = across + 0.35 * high * (cloudy(wander, high * 1.6, 111, 2) - 0.5)
    up = up + 0.42 * high * (cloudy(wander, high * 2.4, 112, 2) - 0.5)
    row = np.floor(up / high)
    shift = random_at(np.stack([row, row * 5, spots.seed], -1), 113)
    # Two stones of a pair share its width unevenly, so that no joint lines up with another.
    pair = np.floor(across / (2 * wide) + shift)
    within = (across / (2 * wide) + shift - pair) * 2 * wide
    split = wide * (0.65 + 0.7 * random_at(np.stack([pair, row, spots.seed], -1), 114))
    second = within > split
    sideways = np.where(second, np.minimum(within - split, 2 * wide - within), np.minimum(within, split - within))
    upright = up - row * high
    return np.minimum(sideways, np.minimum(upright, high - upright)), random_at(np.stack([pair * 2 + second, row, spots.seed], -1), 115)


def stones(spots: Place, away: np.ndarray, which: np.ndarray, joint: float) -> Coat:
    """Stones of a wall by how far each spot is from its stone's edge."""
    at = spots.at
    face = rise(away, 0.35 * joint, 2.4 * joint)
    rough = cloudy(at, 0.09, 116, 4)
    colour = mix(mix(STONE, STONE_DARK, rise(rough, 0.62, 0.30)), STONE_PALE, 0.5 * rise(rough, 0.55, 0.85))
    colour = colour * (0.62 + 0.72 * which)[:, None] * (1 + 0.10 * (which[:, None] - 0.5) * np.array((1.5, 0.2, -1.2), np.float32))
    cracks = rise(np.abs(cloudy(at, 0.16, 117, 4) - 0.5), 0.5 * spots.fine(0.008), 0) * (which > 0.55)
    colour = mix(mix(MORTAR, colour, face), MORTAR, 0.7 * cracks)
    return Coat(colour, 0.93, 0, 0.020 * face + 0.007 * rough - 0.006 * cracks)


def masonry(spots: Place) -> Coat:
    """A wall of rough blocks. Its own x runs along it and its y up it."""
    ends, tops = np.abs(spots.out[:, 0]) > 0.7, np.abs(spots.out[:, 1]) > 0.7
    across, up = np.where(ends, spots.own[:, 2], spots.own[:, 0]), np.where(tops, spots.own[:, 2], spots.own[:, 1])
    return stones(spots, *courses(across, up, spots, 0.36, 0.24), joint=max(0.018, spots.texel))


def masonry_up(spots: Place) -> Coat:
    """The same wall where its own x runs up it, as a chimney's does."""
    sides, tops = np.abs(spots.out[:, 1]) > 0.7, np.abs(spots.out[:, 0]) > 0.7
    across, up = np.where(sides, spots.own[:, 2], spots.own[:, 1]), np.where(tops, spots.own[:, 2], spots.own[:, 0])
    return stones(spots, *courses(across, up, spots, 0.27, 0.19), joint=max(0.015, spots.texel))


def laid_round(spots: Place) -> tuple[np.ndarray, np.ndarray]:
    """How far round an upright axis, which is a part's own x, each spot is, and how far up it."""
    across = np.arctan2(spots.own[:, 1], spots.own[:, 2]) * np.maximum(np.hypot(spots.own[:, 1], spots.own[:, 2]), 0.2)
    flat = np.abs(spots.out[:, 0]) > 0.7
    return across, np.where(flat, np.hypot(spots.own[:, 1], spots.own[:, 2]), spots.own[:, 0])


def round_masonry(spots: Place) -> Coat:
    """Rough blocks laid round an upright axis, which is its own x."""
    return stones(spots, *courses(*laid_round(spots), spots, 0.27, 0.19), joint=max(0.015, spots.texel))


def brick(spots: Place) -> Coat:
    ends = np.abs(spots.out[:, 0]) > 0.7
    away, which = courses(np.where(ends, spots.own[:, 2], spots.own[:, 0]), spots.own[:, 1], spots, 0.23, 0.095)
    coat = stones(spots, away, which, max(0.009, 0.8 * spots.texel))
    return Coat(coat.colour * np.array((1.25, 0.74, 0.58), np.float32), 0.95, 0, coat.relief)


def bare_stone(base: np.ndarray, dark: np.ndarray, pale: np.ndarray, deep: np.ndarray, lichen: float, broad: float = 1.0) -> Callable[[Place], Coat]:
    """Bare stone, pitted and split, its cracks this deep a colour, and this much lichen on it. `broad` is how much larger than on a boulder its patches and splits are, for a crag."""

    def paint(spots: Place) -> Coat:
        at = spots.at / broad
        rough = cloudy(at, 0.20, 121, 5)
        split = rise(np.abs(cloudy(at * (1, 1, 0.5), 0.45, 122, 4) - 0.5), 0.7 * spots.fine(0.010) / broad, 0)
        pits = rise(blotches(at, spots.fine(0.022) / broad, 123), 0.70, 0.90)
        colour = mix(mix(base, dark, rise(rough, 0.60, 0.32)), pale, 0.55 * rise(rough, 0.52, 0.80))
        grown = rise(cloudy(at, 0.11, 124), 0.62, 0.70) * rise(spots.out_there[:, 2], -0.2, 0.4)
        colour = mix(colour, rgb("#857c55"), lichen * grown)
        rubbed = rise(spots.edge + 0.03 * (rough - 0.5), spots.fine(0.014), 0)
        return Coat(mix(mix(colour, pale, 0.5 * rubbed), deep, 0.8 * split + 0.35 * pits), 0.94, 0, broad * (0.014 * rough - 0.010 * split - 0.004 * pits))

    return paint


rock = bare_stone(STONE, STONE_DARK, STONE_PALE, MORTAR, 0.40)


def cob(spots: Place) -> Coat:
    """Clay slapped on by hand, baked, cracked and black with smoke."""
    coat = rock(spots)
    crazed, _ = pebbles(spots.at, 0.16, 126)
    split = rise(crazed, 0.09, 0.02)
    return Coat(mix(coat.colour * np.array((0.80, 0.58, 0.44), np.float32), MORTAR, 0.8 * split), 0.95, 0, coat.relief - 0.010 * split)


def tiled(base: np.ndarray, dark: np.ndarray, pale: np.ndarray, wide: float) -> Callable[[Place], Coat]:
    """A row of shingles or slates: its own x runs down the roof and its y along the row."""

    def paint(spots: Place) -> Coat:
        down, across = spots.own[:, 0], spots.own[:, 1]
        across = across / wide + spots.tone * 5 + 0.16 * (cloudy(spots.at, 0.30, 131, 2) - 0.5)
        column = np.floor(across)
        which = random_at(np.stack([column, spots.seed, column * 3], -1), 132)
        away = np.minimum(across - column, 1 - across + column) * wide
        gap = rise(away, spots.fine(0.016), 0.35 * spots.fine(0.010))
        fibres = strands(spots.at, spots.grain, spots.fine(0.009), 0.20, 133)
        aged = cloudy(spots.at, 0.24, 134, 4)
        colour = mix(mix(base, dark, rise(aged, 0.62, 0.32)), pale, 0.6 * rise(aged, 0.55, 0.85)) * (0.50 + 0.85 * which + 0.35 * (fibres - 0.5))[:, None]
        foot = rise(down, 0.5 * spots.half[:, 0], spots.half[:, 0])
        colour = mix(colour, pale, 0.30 * foot * fibres)
        # Each lies a little askew, higher at one side than at the other.
        askew = (across - column - 0.5) * (which - 0.5) * 0.050
        return Coat(mix(colour, WOOD_DEEP * 0.7, gap), 0.86, 0, 0.0040 * fibres + askew - 0.018 * gap)

    return paint


def thatch(spots: Place) -> Coat:
    """Old straw, rotting black where the wet stays."""
    at = spots.at
    straws = strands(at, spots.grain, spots.fine(0.010), 0.32, 141)
    bundles = strands(at, spots.grain, 0.075, 0.55, 142)
    rot = cloudy(at, 0.60, 143, 4)
    # Straw and rot differ little, in wide soft spots: patches of bright straw, dark rot and green moss looked like an army's camouflage.
    colour = mix(mix(STRAW, STRAW_ROTTEN, 0.55 + 0.35 * rise(rot, 0.20, 0.75)), STRAW_PALE, 0.22 * rise(straws, 0.60, 0.95))
    colour = colour * (0.42 + 0.60 * straws + 0.42 * bundles)[:, None]
    return Coat(colour, 0.97, 0, 0.010 * straws + 0.030 * bundles)


def bark(spots: Place) -> Coat:
    """Bark in deep furrows, peeling pale here and there."""
    at = spots.at
    ridges = strands(at, spots.grain, spots.fine(0.024), 0.30, 151)
    fine = strands(at, spots.grain, spots.fine(0.008), 0.08, 152)
    furrows = rise(ridges, 0.52, 0.22)
    peeled = rise(cloudy(at, 0.28, 153), 0.62, 0.74)
    colour = mix(mix(BARK, BARK_DEEP, 0.92 * furrows), BARK_PALE, 0.55 * rise(ridges, 0.55, 0.9) * (0.4 + 0.6 * peeled))
    return Coat(colour * (0.72 + 0.5 * fine)[:, None], 0.94, 0, 0.026 * ridges + 0.005 * fine)


def iron(spots: Place) -> Coat:
    coat = grim.iron(spots)
    # The board gives metal nothing to mirror, so it is painted more than it shines.
    return Coat(coat.colour * 0.80, np.maximum(coat.rough, 0.45), coat.metal * 0.30, coat.relief)


def bronze(spots: Place) -> Coat:
    coat = grim.brass(spots)
    green = rise(cloudy(spots.at, 0.06, 161), 0.52, 0.70)
    return Coat(mix(coat.colour, rgb("#3f5c4c"), 0.6 * green), 0.55 + 0.3 * green, 0.3 * (1 - green), coat.relief)


def gilt(spots: Place) -> Coat:
    """Church gold, rubbed and filthy."""
    dull = rise(cloudy(spots.at, 0.07, 641, 4), 0.40, 0.72)
    return Coat(mix(GILT, GILT_DARK, 0.85 * dull), 0.38 + 0.3 * dull, 0.35 * (1 - dull), 0.002 * blotches(spots.at, 0.02, 642))


def brass(spots: Place) -> Coat:
    """Brass that nobody polishes: brown in broad patches, yellow where hands take hold of it."""
    dull = rise(cloudy(spots.at, 0.13, 645, 3), 0.30, 0.80)
    return Coat(mix(rgb("#b98a3c"), rgb("#5b4119"), 0.75 * dull), 0.36 + 0.3 * dull, 0.32 * (1 - dull), 0.001 * blotches(spots.at, 0.02, 646))


def church_silver(spots: Place) -> Coat:
    """Church silver, black where nobody's thumb rubs it. Like all metal here it is painted more than it shines."""
    tarnished = rise(cloudy(spots.at, 0.05, 651, 4), 0.42, 0.74)
    return Coat(mix(SILVER, SILVER_DARK, 0.80 * tarnished), 0.34 + 0.3 * tarnished, 0.30 * (1 - tarnished), 0.001 * blotches(spots.at, 0.015, 652))


def coins(spots: Place) -> Coat:
    """A heap of coins seen from above: each its own edge, tone and shade under the next."""
    inside, which = pebbles(spots.at * (1, 1, 0.6), spots.fine(0.046), 661)
    lit = rise(inside, 0.06, 0.30)
    colour = mix(GILT_DARK * 0.45, mix(GILT, rgb("#e0b04c"), which), lit) * (0.72 + 0.4 * which)[:, None]
    return Coat(colour, 0.42, 0.25 * lit, 0.006 * lit)


def picture_of(name: str, ground: np.ndarray) -> Callable[[Place], Coat]:
    """A picture out of `pipeline/sources/pictures/`, laid over the face of a part whose grain runs up it; everywhere else on it is only its `ground`."""

    def painted(spots: Place) -> Coat:
        points = pixels_of(name)
        rows, columns = points.shape[:2]
        up, aside = (spots.own[:, axis] / (2 * spots.half[:, axis]) + 0.5 for axis in (0, 1))
        colour = points[np.clip((up * rows).astype(int), 0, rows - 1), np.clip(((1 - aside) * columns).astype(int), 0, columns - 1)]
        dirt = rise(cloudy(spots.at, 0.16, 671), 0.50, 0.85)
        return Coat(np.where((spots.out[:, 2] > 0.5)[:, None], colour * (1 - 0.35 * dirt)[:, None], ground), 0.55, 0, 0.0006 * blotches(spots.at, 0.012, 672))

    return painted


@cache
def pixels_of(name: str) -> np.ndarray:
    """A picture's points, its lowest row first, as Blender gives them."""
    picture = bpy.data.images.load(str(PICTURES / name))
    columns, rows = picture.size
    return np.array(picture.pixels[:], np.float32).reshape(rows, columns, -1)[..., :3]


def parchment(spots: Place) -> Coat:
    """A prayer or a warrant: lines of ink, a red seal, brown edges."""
    own, half = spots.own, spots.half
    down, across = own[:, 0] / (2 * half[:, 0]), own[:, 1] / (2 * half[:, 1])
    line = 0.5 + 0.5 * np.sin(down * 2 * np.pi * 9)
    words = rise(blotches(spots.at * (1.0, 2.2, 1), 0.030, 171), 0.36, 0.46)
    written = rise(line, 0.55, 0.85) * words * (np.abs(across) < 0.38) * (down > 0.12) * (down < 0.74)
    stained = cloudy(spots.at, 0.09, 172)
    colour = mix(mix(PAGE, PAGE_DARK, rise(stained, 0.45, 0.80)), PAGE_DARK * 0.5, rise(np.abs(across), 0.40, 0.50))
    seal = np.hypot((down - 0.84) * half[:, 0] / half[:, 1], across - 0.12) < 0.17
    return Coat(mix(mix(colour, INK, 0.85 * written), SEAL, seal * 0.95), 0.9)


def seal_wax(spots: Place) -> Coat:
    """Red wax, poured thick and pressed: dark where it pooled, worn bright where the stamp stood it up."""
    pooled, crust = cloudy(spots.at, 0.09, 175, 4), cloudy(spots.at, 0.030, 176, 3)
    colour = mix(mix(rgb("#a3231a"), rgb("#4f0d0a"), rise(pooled, 0.35, 0.75)), rgb("#cf5a48"), 0.45 * rise(spots.edge, spots.fine(0.010), 0))
    return Coat(colour * (0.85 + 0.3 * crust)[:, None], 0.40, 0, 0.003 * crust)


def lashing(spots: Place) -> Coat:
    turns = np.sin(spots.own[:, 0] * 2 * np.pi / spots.fine(0.020) + spots.own[:, 1] * 20)
    colour = mix(rgb("#7d6746"), rgb("#33271a"), 0.5 - 0.5 * turns) * (0.7 + 0.5 * blotches(spots.at, 0.02, 181))[:, None]
    return Coat(colour, 0.95, 0, 0.0050 * turns)


def horn(spots: Place) -> Coat:
    rings = 0.5 + 0.5 * np.sin((spots.at * spots.grain).sum(-1) * 2 * np.pi / 0.035)
    return Coat(mix(rgb("#3d3023"), rgb("#8a7655"), 0.55 * rings * cloudy(spots.at, 0.08, 191)), 0.6, 0, 0.0025 * rings)


def ember(spots: Place) -> Coat:
    """Firelight behind filthy glass or between coals."""
    hot = cloudy(spots.at, 0.16, 195)
    soot = rise(cloudy(spots.at, 0.10, 196), 0.52, 0.72)
    colour = mix(mix(EMBER_LOW, EMBER, rise(hot, 0.35, 0.65)), WOOD_DEEP, 0.85 * soot)
    return Coat(colour, 0.6, 0, 0, 0.9 * (1 - soot))


def blood_glass(spots: Place) -> Coat:
    """Red panes, some black with soot, with a fire behind them."""
    pane = np.floor(spots.own[:, :2] / 0.115)
    which = random_at(np.stack([pane[:, 0], pane[:, 1], spots.seed], -1), 199)
    hot = cloudy(spots.at, 0.30, 200)
    lit = rise(which, 0.12, 0.35) * (0.55 + 0.6 * hot)
    return Coat(mix(rgb("#1c0504"), mix(rgb("#8c1208"), rgb("#ff7a30"), rise(hot + 0.4 * (which - 0.5), 0.45, 0.80)), lit), 0.5, 0, 0, 0.85 * lit)


def soul(spots: Place) -> Coat:
    """The cold green light of what isn't quite dead."""
    hot = cloudy(spots.at * (1, 0.5, 1), 0.22, 198)
    return Coat(mix(rgb("#12594a"), rgb("#b8ffe6"), rise(hot, 0.35, 0.72)), 0.6, 0, 0, 0.35 + 0.6 * rise(hot, 0.35, 0.7))


def coals(spots: Place) -> Coat:
    lump, which = pebbles(spots.at, 0.060, 197)
    glowing = rise(lump, 0.42, 0.08) * (0.4 + 0.6 * which)
    return Coat(mix(CHAR, mix(EMBER_LOW, EMBER, glowing), glowing), 0.9, 0, 0.012 * lump, glowing)


def pit(spots: Place) -> Coat:
    """Darkness with nothing in it."""
    return Coat(np.broadcast_to(np.array((0.012, 0.009, 0.008), np.float32), spots.at.shape), 1.0)


def soil(spots: Place) -> Coat:
    lump, which = pebbles(spots.at, 0.045, 201)
    return Coat(mix(rgb("#241a12"), rgb("#4b3826"), 0.5 * which + 0.5 * cloudy(spots.at, 0.10, 202)), 0.98, 0, 0.012 * lump)


def ashes(spots: Place) -> Coat:
    drift = cloudy(spots.at, 0.35, 203, 4)
    return Coat(mix(CHAR * 1.4, ASH, rise(drift, 0.35, 0.72)), 1.0, 0, 0.02 * drift)


def meat(spots: Place) -> Coat:
    at = spots.at
    sinew = strands(at, spots.grain, spots.fine(0.010), 0.10, 211)
    fat = rise(cloudy(at * (0.5, 1, 1), 0.07, 212), 0.56, 0.68)
    return Coat(mix(mix(MEAT, MEAT_DARK, rise(sinew, 0.6, 0.3)), FAT, 0.75 * fat), 0.42, 0, 0.004 * sinew)


def gore(spots: Place) -> Coat:
    """What fills a bucket or a trough here, thick and still wet."""
    clots, which = pebbles(spots.at, 0.05, 215)
    return Coat(mix(rgb("#3a0806"), rgb("#7a120c"), 0.4 * which + 0.5 * clots), 0.18, 0, 0.004 * clots)


def foliage(spots: Place) -> Coat:
    """A mass of small dark leaves, half of them dead."""
    leaf, which = pebbles(spots.at, max(0.055, 2.6 * spots.texel), 221)
    dead = rise(cloudy(spots.at, 0.35, 222) + 0.35 * (which - 0.5), 0.50, 0.66)
    colour = mix(mix(LEAF_DARK, LEAF, 0.2 + 0.8 * which), LEAF_DEAD * (0.5 + 0.8 * which)[:, None], dead)
    return Coat(mix(LEAF_DARK * 0.5, colour, rise(leaf, 0.04, 0.45)), 0.92, 0, 0.022 * leaf)


def dead_leaf(spots: Place) -> Coat:
    """Curled brown and rust-red leaves, each of another shade."""
    shade, warm = cloudy(spots.own, 0.45, 224, 2), cloudy(spots.own, 0.45, 225, 2)
    colour = mix(mix(rgb("#2a1c12"), rgb("#6a4a26"), rise(shade, 0.35, 0.68)), rgb("#64220f"), 0.8 * rise(warm, 0.52, 0.66))
    return Coat(colour * (0.75 + 0.5 * strands(spots.at, spots.grain, spots.fine(0.012), 0.08, 226))[:, None], 0.92)


def needles(spots: Place) -> Coat:
    lines = strands(spots.at, spots.grain, spots.fine(0.014), 0.12, 231)
    dead = rise(cloudy(spots.at, 0.40, 232), 0.42, 0.60)
    colour = mix(mix(rgb("#0f110b"), rgb("#2d321d"), lines), rgb("#573c20") * (0.6 + 0.6 * lines)[:, None], 0.9 * dead)
    return Coat(colour, 0.95, 0, 0.012 * lines)


def linen(tint: str, seed: int = 0) -> Callable[[Place], Coat]:
    """Filthy cloth dyed this colour."""
    plain, dye = grim.cloth(4, seed=seed), rgb(tint)

    def paint(spots: Place) -> Coat:
        coat = plain(spots)
        folds = strands(spots.at, spots.grain, 0.05, 0.4, 241 + seed)
        return Coat(coat.colour * dye * (0.70 + 0.6 * folds)[:, None], 0.96, 0, coat.relief + 0.006 * folds)

    return paint


def hot_coal(spots: Place) -> Coat:
    """A small coal that never goes out: red through and through, black with ash at its corners."""
    hot, ash = cloudy(spots.at, 0.030, 656), rise(cloudy(spots.at, 0.022, 657, 4), 0.56, 0.70)
    colour = mix(rgb("#8f1505"), rgb("#e2480c"), rise(hot, 0.35, 0.68))
    return Coat(mix(colour, rgb("#2a1a15"), 0.8 * ash), 0.8, 0, 0, 0.32 * (1 - ash))


def parrot_feather(spots: Place) -> Coat:
    """A feather far too green for an angel: red down at the quill, blue at its tip, its barbs slanting up from the shaft."""
    up = spots.own[:, 1] / spots.half[:, 1] + 0.14 * (cloudy(spots.at, 0.03, 655) - 0.5)
    barbs = 0.5 + 0.5 * np.sin((spots.own[:, 1] - 0.8 * np.abs(spots.own[:, 0])) * 2 * np.pi / 0.011)
    colour = mix(mix(rgb("#a3241a"), rgb("#4f8f2f"), rise(up, 0.17, 0.30)), rgb("#23614a"), rise(up, 0.50, 0.80))
    colour = mix(colour, rgb("#234f86"), rise(up, 0.84, 0.96))
    return Coat(colour * (0.66 + 0.40 * barbs)[:, None], 0.6, 0, 0.0008 * barbs)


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


def as_grim(paint: Callable[[Place], Coat], dimmed: float = 1.0) -> Callable[[Place], Coat]:
    """A paint of the grim figures' own."""

    def own(spots: Place) -> Coat:
        coat = paint(spots)
        return Coat(coat.colour * dimmed, coat.rough, coat.metal * 0.3, coat.relief, coat.glow)

    return own


def old_bone(spots: Place) -> Coat:
    """Bone that has hung in smoke and rain for years: dull and brown, or it glares where a lamp hangs near."""
    clean = grim.bone(spots)
    return Coat(clean.colour * 0.5, 0.95, 0, clean.relief)


SURFACES: dict[str, Callable[[Place], Coat]] = {
    "wood": wooden(WOOD, WOOD_DARK, PALE, 0.55),
    "dark_wood": wooden(WOOD * 0.74, WOOD_DARK * 0.74, GREY, 0.35),
    "pale_wood": wooden(rgb("#77644a"), WOOD, rgb("#a8977a"), 0.75),
    "charred": charred,
    "plaster": plaster,
    "masonry": masonry,
    "masonry_up": masonry_up,
    "round_masonry": round_masonry,
    "brick": brick,
    "rock": rock,
    "crag": bare_stone(rgb("#5a545a"), rgb("#2c282c"), rgb("#8d868b"), rgb("#0e0b0d"), 0.10, 2.4),
    "cob": cob,
    "shingle": tiled(rgb("#5d4a39"), rgb("#261d17"), rgb("#8d7c67"), 0.24),
    "slate": tiled(SLATE, SLATE_DARK, SLATE_PALE, 0.28),
    "thatch": thatch,
    "bark": bark,
    "iron": iron,
    "bronze": bronze,
    "brass": brass,
    "gilt": gilt,
    "church_silver": church_silver,
    "coins": coins,
    "burning_town": picture_of("burning-town.jpg", WOOD_DARK),
    "parchment": parchment,
    "lashing": lashing,
    "horn": horn,
    "goat_horn": as_grim(horn, 0.5),
    "ember": ember,
    "coals": coals,
    "hot_coal": hot_coal,
    "soul": soul,
    "blood_glass": blood_glass,
    "pit": pit,
    "soil": soil,
    "ashes": ashes,
    "meat": meat,
    "gore": gore,
    "foliage": foliage,
    "dead_leaf": dead_leaf,
    "parrot_feather": parrot_feather,
    "needles": needles,
    "bone": as_grim(grim.bone, 0.92),
    "old_bone": old_bone,
    "hollow": as_grim(grim.hollow, 0.6),
    "wax": as_grim(grim.wax),
    "seal_wax": seal_wax,
    "flame": as_grim(grim.flame),
    "rope": as_grim(grim.rope, 0.8),
    "hide": as_grim(grim.hide),
    "cloth": linen("#b0a184"),
    "sacking": linen("#8a6f4c", 7),
    "red_cloth": linen("#a02a1c", 3),
    "black_cloth": linen("#4a433e", 5),
    "silver": silver,
    "sailcloth": canvas("#8d8068", 11),
    "bandage": linen("#c4b797", 12),
    "blanket": linen("#5b4a3c", 13),
    "red_stripes": striped("#9a2c1c", "#b0a184", 0.42, 14),
    "gold_stripes": striped("#a8762a", "#3a2f2c", 0.42, 16),
    "strap": as_grim(grim.strap),
}
SHINING = {"ember", "flame", "coals", "soul", "blood_glass"}
"""What gives off light, which dirt doesn't dim."""
