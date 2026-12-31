"""One of the two largest devils in Hell, who keep its last door: the flayer's build half as large again, its hide gone grey as ash, in the red of the law, with the key on its belt."""
from dataclasses import replace

import grim
import numpy as np
from build import Build
from figure import Figure, Piece
from forms import Clay, ball, hoop, limb, slab
from noise import blotches, cloudy
from paint import Coat, Spots, mix, rgb, rise
from rags import dyed
from skeleton import Skeleton

import flayer

ASH, PALE_ASH = rgb("#4b4642"), rgb("#978b7c")
LAW = (0.55, 0.075, 0.060)
"""What the colour of its cloth is multiplied by."""
LONG = 0.300
"""The key's shaft, in metres on the flayer's own bones."""


def ashen(spots: Spots) -> Coat:
    """The flayer's burnt hide under old ash, which its cracks still glow through."""
    burnt = flayer.charred(spots)
    ash = mix(ASH, PALE_ASH, rise(cloudy(spots.at, 0.090, 81) + 0.35 * (blotches(spots.at, 0.018, 82) - 0.5), 0.34, 0.68))
    return replace(burnt, colour=mix(burnt.colour, ash, 0.80 * (1 - rise(np.asarray(burnt.glow), 0.02, 0.20))))


def great_key(build: Build, at: np.ndarray) -> Piece:
    """The key to the last door, as long as a man's forearm, on an iron ring."""
    ring = at + (0, -0.030, -0.030)
    bow = ring + (0.004, -0.022, -0.082)
    tip = bow + (0.012, -0.048, -0.050 - LONG)
    bits = [slab(tip + (0.034, 0, low), (0.030, 0.0085, 0.0125), "pelvis", "brass", rounding=0.003) for low in (0.016, 0.056, 0.096)]
    forms = [
        hoop(ring, (1, 0, 0), (0.036, 0.036), 0.0090, 0.0100, "pelvis", "iron", up=(0, 1, 0)),
        hoop(bow, (0, 1, 0), (0.046, 0.052), 0.0130, 0.0150, "pelvis", "brass"),
        limb([bow - (0, 0, 0.050), tip], [0.0135, 0.0120], "pelvis", "brass"),
        ball(bow - (0, 0, 0.066), (0.021, 0.019, 0.013), "pelvis", "brass"),
        *bits,
    ]
    return Piece(Clay(forms), flayer.MESH, 0.0034, 520)


def figure(skeleton: Skeleton) -> Figure:
    cloth = grim.bloodied(dyed(grim.cloth(1.0, seed=12, weave=0.4), LAW), (0, -0.20, 0.55), (0.10, 0.12, 0.10))
    return flayer.figure(skeleton, ashen, cloth, great_key)
