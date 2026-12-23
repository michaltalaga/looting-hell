"""Paints for worn gear: steel, brass and leather."""
import numpy as np

from forms import unit
from noise import blotches, cloudy, strands
from paint import Coat, Spots, mix, rgb, rise

LEATHER, LEATHER_DARK, LEATHER_WORN = rgb("#7a4a2a"), rgb("#3b2115"), rgb("#a87246")
STEEL, STEEL_DARK, RUST = rgb("#b9bec4"), rgb("#5d636b"), rgb("#7c4a2c")
BRASS, BRASS_DARK = rgb("#c99a3c"), rgb("#6e4a1e")


def steel(spots: Spots) -> Coat:
    at = spots.at
    worn = cloudy(at, 0.05, 41)
    scratches = strands(at, np.broadcast_to(unit((0.5, 0.6, 0.6)), at.shape), 0.0016, 0.022, 7)
    rust = rise(cloudy(at, 0.03, 44), 0.62, 0.80)
    colour = mix(STEEL, STEEL_DARK, 0.7 * rise(worn, 0.60, 0.25)) * (0.86 + 0.22 * scratches)[:, None]
    return Coat(mix(colour, RUST, 0.65 * rust), 0.34 + 0.18 * worn + 0.3 * rust, 1 - 0.8 * rust, 0.0016 * worn)



def brass(spots: Spots) -> Coat:
    return Coat(mix(BRASS, BRASS_DARK, rise(cloudy(spots.at, 0.012), 0.55, 0.85)), 0.34, 1.0, 0.0004 * blotches(spots.at, 0.004))



def leather(spots: Spots) -> Coat:
    at = spots.at
    worn = cloudy(at, 0.045, 25)
    cracks = rise(np.abs(cloudy(at, 0.022, 26) - 0.5), 0.030, 0.0)
    colour = mix(mix(LEATHER, LEATHER_DARK, rise(worn, 0.55, 0.25)), LEATHER_WORN, 0.45 * rise(worn, 0.60, 0.85))
    return Coat(colour * (0.90 + 0.18 * blotches(at, 0.006) - 0.22 * cracks)[:, None], 0.55, 0, 0.0015 * worn - 0.0008 * cracks)



def strap(spots: Spots) -> Coat:
    coat = leather(spots)
    return Coat(coat.colour * 0.62, 0.5, 0, coat.relief)
