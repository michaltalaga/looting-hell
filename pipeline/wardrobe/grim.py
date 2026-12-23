"""Paints for a filthy, worn-out world: cloth and leather pale enough to be dyed, rusted iron, wax, bone and blood."""
import numpy as np

from forms import unit
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise

CLOTH, CLOTH_DARK, CLOTH_LIGHT = rgb("#c9c2b8"), rgb("#8d857b"), rgb("#efe9df")
STAIN, SOOT, EARTH = rgb("#5e4c3a"), rgb("#2d2724"), rgb("#4a3a2b")
BLOOD, BLOOD_OLD = rgb("#470b08"), rgb("#2a0f0b")
HIDE, HIDE_DARK, HIDE_WORN = rgb("#5a3d2a"), rgb("#2a1b13"), rgb("#8b6646")
IRON, IRON_DARK, RUST, RUST_BRIGHT = rgb("#8a8a88"), rgb("#3c3b3c"), rgb("#6b3a22"), rgb("#a35c2e")
BRASS, BRASS_DARK = rgb("#a9803a"), rgb("#4a3318")
WOOD, WOOD_DARK, WOOD_LIGHT = rgb("#5f452c"), rgb("#2a1b11"), rgb("#87663f")
WAX, WAX_OLD, WICK = rgb("#e0cfa2"), rgb("#a98d5c"), rgb("#1b1512")
BONE, BONE_BROWN, HOLLOW = rgb("#cdbb92"), rgb("#7f6540"), rgb("#1d130d")
FIRE, FIRE_LOW = rgb("#ffd27a"), rgb("#ff7a1e")


def cloth(coarse: float = 1.0, mud_from: float = 0.0, mud_to: float = 0.0, seed: int = 0, weave: float = 1.0) -> Paint:
    """Undyed cloth, threadbare, stained and patched; earth creeps up it between two heights."""

    def paint(spots: Spots) -> Coat:
        at = spots.at
        threads = 0.5 + 0.25 * weave * np.sin(at[:, 2] * 1500 / coarse) * np.sin((at[:, 0] + at[:, 1]) * 1500 / coarse)
        faded = cloudy(at, 0.13, 21 + seed)
        colour = mix(mix(CLOTH, CLOTH_DARK, 0.85 * rise(faded, 0.55, 0.28)), CLOTH_LIGHT, 0.55 * rise(faded, 0.55, 0.82))
        fibres = strands(at, spots.grain, 0.0050, 0.050, 4 + seed)
        creases = cloudy(at * (1, 1, 0.40), 0.050, 14 + seed)
        stains = rise(cloudy(at, 0.085, 31 + seed), 0.57, 0.70)
        rings = rise(np.abs(cloudy(at, 0.085, 31 + seed) - 0.585), 0.016, 0.004)
        colour = mix(colour, STAIN, 0.50 * stains + 0.35 * rings)
        soot = rise(cloudy(at * (1, 1, 0.5), 0.16, 37 + seed), 0.56, 0.78)
        colour = mix(colour, SOOT, 0.55 * soot)
        if mud_to != mud_from:
            mud = rise(at[:, 2] + 0.16 * (cloudy(at * (1, 1, 0.3), 0.035, 41 + seed) - 0.5), mud_from, mud_to)
            colour = mix(colour, EARTH, 0.85 * mud)
        worn = 0.66 + 0.18 * threads + 0.20 * fibres + 0.18 * creases
        return Coat(colour * worn[:, None], 0.94, 0, 0.0005 * threads + 0.0010 * fibres + 0.0034 * creases)

    return paint


def bloodied(under: Paint, middle: tuple[float, float, float], size: tuple[float, float, float]) -> Paint:
    """Blood wiped and dripped over whatever paint this is, round a place."""

    def paint(spots: Spots) -> Coat:
        coat = under(spots)
        at = spots.at
        near = 1.15 - np.linalg.norm((at - np.array(middle)) / np.array(size), axis=-1)
        splashed = near + 1.1 * (cloudy(at * (1, 1, 0.40), 0.045, 81) - 0.5) + 0.5 * (cloudy(at, 0.014, 83) - 0.5)
        blood = rise(splashed, 0.42, 0.58)
        drops = rise(blotches(at, 0.016, 84), 0.80, 0.88) * rise(near, 0.0, 0.5)
        share = np.maximum(blood, drops)
        colour = mix(coat.colour, mix(BLOOD_OLD, BLOOD, cloudy(at, 0.03, 85)), 0.88 * share)
        return Coat(colour, coat.rough * (1 - 0.40 * share), coat.metal, coat.relief)

    return paint


def lining(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(SOOT * 0.8, spots.at.shape), 0.96)


def hide(spots: Spots) -> Coat:
    """Leather, cracked and greasy."""
    at = spots.at
    worn = cloudy(at, 0.050, 25)
    cracks = rise(np.abs(cloudy(at, 0.020, 26) - 0.5), 0.032, 0.0)
    colour = mix(mix(HIDE, HIDE_DARK, rise(worn, 0.58, 0.26)), HIDE_WORN, 0.55 * rise(worn, 0.60, 0.82))
    scuffs = rise(strands(at, spots.grain, 0.003, 0.03, 28), 0.72, 0.95)
    colour = mix(colour, HIDE_WORN * 1.1, 0.35 * scuffs)
    return Coat(colour * (0.84 + 0.22 * blotches(at, 0.006) - 0.35 * cracks)[:, None], 0.52 + 0.2 * scuffs, 0, 0.0020 * worn - 0.0012 * cracks)


def strap(spots: Spots) -> Coat:
    coat = hide(spots)
    return Coat(coat.colour * 0.62, 0.5, 0, coat.relief)


def iron(spots: Spots) -> Coat:
    """Iron eaten by rust, scratched bright in places."""
    at = spots.at
    eaten = 0.6 * cloudy(at, 0.045, 44) + 0.4 * cloudy(at, 0.012, 45)
    rust = rise(eaten, 0.40, 0.56)
    bright = rise(cloudy(at, 0.018, 46), 0.52, 0.74)
    scratches = strands(at, np.broadcast_to(unit((0.5, 0.6, 0.6)), at.shape), 0.0016, 0.022, 7)
    colour = mix(IRON, IRON_DARK, 0.75 * rise(cloudy(at, 0.06, 41), 0.62, 0.30)) * (0.78 + 0.34 * scratches)[:, None]
    colour = mix(colour, mix(RUST, RUST_BRIGHT, bright), 0.92 * rust)
    pits = rise(blotches(at, 0.0050, 47), 0.68, 0.85) * rust
    return Coat(colour * (1 - 0.35 * pits)[:, None], 0.40 + 0.48 * rust, 0.85 * (1 - rust), 0.0012 * rust + 0.0008 * scratches - 0.0016 * pits)


def brass(spots: Spots) -> Coat:
    dull = rise(cloudy(spots.at, 0.012), 0.42, 0.75)
    return Coat(mix(BRASS, BRASS_DARK, dull), 0.42 + 0.3 * dull, 0.9 - 0.5 * dull, 0.0004 * blotches(spots.at, 0.004))


def wax(spots: Spots) -> Coat:
    at = spots.at
    runs = strands(at, np.broadcast_to(np.array((0, 0, 1.0)), at.shape), 0.0045, 0.05, 51)
    return Coat(mix(WAX, WAX_OLD, 0.8 * rise(cloudy(at, 0.02, 52), 0.45, 0.75)) * (0.80 + 0.28 * runs)[:, None], 0.42, 0, 0.0022 * runs, 0.10)


def flame(spots: Spots) -> Coat:
    """Fire: brightest inside its foot."""
    return Coat(mix(FIRE, FIRE_LOW, rise(cloudy(spots.at, 0.012, 55), 0.40, 0.70)), 1.0, 0, 0, 1.0)


def bone(spots: Spots) -> Coat:
    at = spots.at
    colour = mix(BONE, BONE_BROWN, 0.85 * rise(cloudy(at, 0.035, 3), 0.62, 0.35))
    cracks = rise(np.abs(cloudy(at, 0.022, 31) - 0.5), 0.012, 0.002)
    return Coat(mix(colour, HOLLOW, 0.6 * cracks) * (0.84 + 0.26 * cloudy(at, 0.008, 6))[:, None], 0.66, 0, 0.0008 * cloudy(at, 0.008, 6) - 0.0012 * cracks)


def hollow(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(HOLLOW, spots.at.shape), 0.9)


def timber(spots: Spots) -> Coat:
    """A handle's or a mallet's wood, black with grease and sweat, split along its grain."""
    at = spots.at
    rings = strands(at, spots.grain, 0.0032, 0.060, 63)
    splits = rise(strands(at, spots.grain, 0.0024, 0.045, 64), 0.80, 0.94)
    greased = rise(cloudy(at, 0.040, 65), 0.62, 0.36)
    colour = mix(mix(WOOD, WOOD_LIGHT, 0.7 * rings), WOOD_DARK, 0.75 * greased)
    return Coat(mix(colour, HOLLOW, 0.8 * splits), 0.72 - 0.25 * greased, 0, 0.0007 * rings - 0.0016 * splits)


def rope(spots: Spots) -> Coat:
    at = spots.at
    twist = np.sin((at @ np.array((0.6, 0.5, 1.0)) + (spots.grain * at).sum(-1) * 0.4) * 2 * np.pi / 0.012)
    return Coat(mix(rgb("#8a7350"), rgb("#4b3a26"), 0.5 - 0.5 * twist) * (0.8 + 0.3 * blotches(at, 0.004))[:, None], 0.95, 0, 0.0016 * twist)


PAINTS: dict[str, Paint] = {
    "lining": lining, "hide": hide, "strap": strap, "iron": iron, "brass": brass, "wax": wax, "flame": flame, "bone": bone, "hollow": hollow, "rope": rope, "timber": timber,
}
