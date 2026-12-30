"""The camp's stray: a starved, dirty cur with mange on its flanks, a dark patch over one eye, one ear hanging and the other
bitten, and round its neck the rope it chewed through."""
from dataclasses import replace

import dog
import gaunt
import grim
import numpy as np
from figure import Figure, Piece
from forms import Clay, Form, ball, facing, hoop, limb
from horns import horns_clay, horns_mesh
from noise import blotches, cloudy, strands
from paint import Coat, Spots, mix, rgb, rise
from skeleton import Skeleton

MESH = "fighter"

STRAW, STRAW_DARK, PALE = rgb("#a98f66"), rgb("#6f5636"), rgb("#cfbd97")
PATCH, PATCH_WORN = rgb("#3a2a20"), rgb("#5b4431")
BARE, SCAB = rgb("#8d5a4c"), rgb("#4a231b")
GREY = rgb("#b9ae9c")


def coat(spots: Spots) -> Coat:
    """Short dirty hair, dark over the back, rubbed off in patches down to scabbed skin."""
    at = spots.at
    ragged = 0.06 * (cloudy(at, 0.05, 14) - 0.5) + 0.03 * (strands(at, spots.grain, 0.012, 0.08, 15) - 0.5)
    colour = mix(STRAW, STRAW_DARK, 0.8 * rise(cloudy(at, 0.11, 21), 0.42, 0.72))
    colour = mix(colour, PALE, 0.7 * rise(0.42 - at[:, 2] + ragged, -0.02, 0.10) * (at[:, 1] > -0.3))
    back = rise(at[:, 2] + ragged - 0.575 - 0.6 * np.abs(at[:, 1] - 0.02), -0.010, 0.014)
    rump = rise(0.105 - np.linalg.norm((at - (0.05, 0.33, 0.52)) / (1.0, 1.1, 1.0), axis=-1) + ragged, -0.008, 0.012)
    colour = mix(colour, mix(PATCH, PATCH_WORN, rise(cloudy(at, 0.07, 22), 0.4, 0.7)), np.maximum(back, rump))
    dirty = rise(at[:, 2] + 0.09 * (cloudy(at, 0.04, 23) - 0.5), 0.22, 0.03)
    colour = mix(colour, grim.EARTH * 0.8, 0.75 * dirty)
    bald = rise(cloudy(at, 0.060, 24), 0.60, 0.66) * rise(at[:, 1], -0.30, -0.24) * rise(at[:, 2], 0.24, 0.30)
    scabs = rise(blotches(at, 0.007, 25), 0.62, 0.84)
    furred = dog.fur(spots, colour, 0.0020)
    skin = mix(BARE, SCAB, scabs) * (0.85 + 0.25 * cloudy(at, 0.02, 26))[:, None]
    return Coat(mix(furred.colour, skin, 0.9 * bald), 0.82 - 0.20 * bald, 0, furred.relief * (1 - bald) + 0.0012 * scabs * bald)


def face(spots: Spots) -> Coat:
    """Grey round the muzzle, with a dark patch over the left eye."""
    x, y, z = spots.at.T
    ragged = 0.03 * (cloudy(spots.at, 0.03, 4) - 0.5)
    colour = mix(STRAW, STRAW_DARK, 0.7 * rise(z + ragged, 0.755, 0.80))
    colour = mix(colour, mix(GREY, PALE, cloudy(spots.at, 0.02, 9)), rise(-0.445 - y + ragged, -0.012, 0.014))
    over_eye = np.linalg.norm((spots.at - (0.040, -0.395, 0.768)) / (0.040, 0.046, 0.040), axis=-1)
    colour = mix(colour, PATCH, rise(over_eye + 8 * ragged, 1.08, 0.94))
    from_eye = np.linalg.norm(np.stack([np.abs(x), y, z], -1) - dog.EYE, axis=-1)
    colour = mix(colour, PATCH * 0.6, rise(from_eye, 0.0225, 0.0160))
    # What ran from its eyes, and the edge of its lips.
    tears = rise(np.abs(np.abs(x) - 0.021 - 0.10 * (y + 0.43)), 0.0045, 0.0015) * rise(-y, 0.425, 0.435) * rise(y, -0.485, -0.470) * rise(z, 0.715, 0.722)
    lips = rise(np.abs(z - 0.691 - 0.10 * (y + 0.50)), 0.006, 0.002) * rise(-y, 0.40, 0.43)
    colour = mix(colour, PATCH * 0.7, np.maximum(0.7 * tears, 0.9 * lips))
    return dog.fur(spots, colour, 0.0009)


def ear(spots: Spots) -> Coat:
    return dog.fur(spots, mix(PATCH, PATCH_WORN, cloudy(spots.at, 0.03, 12)), 0.0009)


def trunk() -> list[Form]:
    return [
        *gaunt.barrel(),
        limb([(0, -0.180, 0.575), (0, -0.265, 0.625), (0, -0.325, 0.705)], [(0.064, 0.086), (0.046, 0.064), (0.044, 0.052)], ("chest", "neck"), "coat", melt=0.045, grain=(0, 0.6, -0.8)),
        # A thin tail, bald as a rat's toward its tip.
        limb([(0, 0.330, 0.550), (0, 0.410, 0.578), (0, 0.490, 0.622), (0, 0.565, 0.690), (0, 0.600, 0.770)], [0.027, 0.018, 0.013, 0.010, 0.004], ("hips", "tail_1", "tail_2"), "coat", melt=0.030, grain=(0, 1, 0.6)),
    ]


def ears() -> list[Form]:
    """The left one hangs down over its eye's corner; the right one is pricked, with two bites out of it."""
    hanging = limb([(0.036, -0.340, 0.782), (0.058, -0.350, 0.818), (0.079, -0.378, 0.808), (0.086, -0.398, 0.762)], [(0.028, 0.014), (0.028, 0.011), (0.024, 0.009), (0.007, 0.005)], "ear_L", "ear", wide=(0.2, 1, 0.1), melt=0.016)
    pricked = limb([(-0.036, -0.338, 0.782), (-0.054, -0.330, 0.826), (-0.066, -0.336, 0.872), (-0.072, -0.354, 0.905)], [(0.029, 0.014), (0.028, 0.011), (0.019, 0.008), (0.004, 0.004)], "ear_R", "ear", wide=(1, -0.35, 0.4), melt=0.016)
    hollow = limb([(-0.043, -0.352, 0.800), (-0.057, -0.346, 0.836), (-0.065, -0.350, 0.868)], [(0.013, 0.009), (0.016, 0.009), (0.007, 0.005)], "ear_R", "ear_inside", wide=(1, -0.35, 0.4), melt=0.007, cut=True)
    bites = [ball((-0.088, -0.340, 0.846), (0.016, 0.030, 0.013), "ear_R", "ear", cut=True), ball((-0.046, -0.340, 0.892), (0.012, 0.030, 0.013), "ear_R", "ear", cut=True)]
    return [hanging, pricked, hollow, *bites]


ROPE_AT, ROPE_WAY = (0, -0.262, 0.622), (0, -0.62, 0.78)


def rope() -> list[Form]:
    """A loop with a knot under its throat, and the end that it bit off, frayed."""
    round_neck = [hoop(ROPE_AT, ROPE_WAY, (0.052, 0.068), 0.0095, 0.018, "neck", "rope")]
    knot = ball((0.004, -0.326, 0.572), (0.017, 0.016, 0.015), "neck", "rope", facing((0.4, 1, 0.3)))
    end = limb([(0.006, -0.330, 0.566), (0.012, -0.345, 0.520), (0.008, -0.340, 0.462), (0.016, -0.344, 0.420)], [0.0085, 0.0080, 0.0080, 0.0080], "neck", "rope")
    frays = [limb([(0.016, -0.344, 0.424), (0.016 + aside, -0.346 + back, 0.386)], [0.0052, 0.0014], "neck", "rope") for aside, back in ((-0.014, 0.004), (0.002, -0.010), (0.015, 0.006))]
    return [*round_neck, knot, end, *frays]


def claws() -> Piece:
    lines, thick, bones = gaunt.claws()
    return Piece(horns_clay(lines, thick, bones, "claw"), MESH, ready=horns_mesh(lines, thick, sides=4, rings=2))


def figure(_skeleton: Skeleton) -> Figure:
    pieces = [
        Piece(Clay([*trunk(), *gaunt.legs(), *dog.skull(), *ears()]), MESH, 0.0032, 6200),
        Piece(Clay(dog.jaw()), MESH, 0.0022, 420),
        Piece(Clay(rope()), MESH, 0.0026, 420),
        replace(dog.teeth(), mesh=MESH),
        claws(),
    ]
    paints = {"coat": coat, "face": face, "ear": ear, "ear_inside": dog.ear_inside, "eye": dog.eye, "lid": dog.lid, "nose": dog.nose, "mouth": dog.mouth, "tongue": dog.tongue, "tooth": dog.tooth, "claw": dog.claw, "rope": grim.rope}
    return Figure(pieces, paints, side=1024, attention=dog.attention, size=0.6)
