"""The den of the camp's stray dog, and what he drags to it.

Each thing he brings lies along its x, on its side as a thing thrown down does, and is narrow enough in its middle for a dog's jaws: he has it across his mouth by that. What of it lies towards the front hangs down there.
"""
from collections.abc import Callable

import numpy as np

from forms import ball, limb
from part import Part, Prop, all_moved, lathe, pole, turned
from remains import _ridged, bone, skull
from sculpted import sculpted
from timber import band, beam, lid, staves
from treasure import candlestick

CLAY = ("prop",)
ALONG = turned((0, 90, 0))
"""Lays down what is made standing, its top to the right."""


def den() -> Prop:
    """An old cask on its side, open to the front, chocked with two stones, its straw trodden out before it."""
    around = [(0.46, 0.0), (0.565, 0.38), (0.60, 0.72), (0.565, 1.06), (0.50, 1.36)]
    cask = staves(around, 13, 0.045, "wood", 3, lost=(5,), broken=(8,)) + [band(radius, (0, 0, high), 0.075, 0.012, sides=13, seed=20 + index) for index, (radius, high) in enumerate(((0.545, 0.22), (0.622, 0.62), (0.602, 1.02)))]
    cask += lid((0, 0, 0.05), 0.45, 0.04, paint="dark_wood", seed=30)
    # What was its top faces the front, a little to the right.
    lying = all_moved(cask, (0, 0.68, 0.585), turned((90, 0, 0)))
    bedding = sculpted([ball((0, 0.10, 0.05), (0.40, 0.62, 0.17), CLAY, "thatch"), ball((-0.08, -0.62, 0.0), (0.52, 0.34, 0.09), CLAY, "thatch", melt=0.08), ball((0.42, -0.70, 0.0), (0.26, 0.22, 0.06), CLAY, "thatch", melt=0.06)], 0.05, 420, seed=6)
    wisps = [beam((x, y, 0.05), (x + wide, y + deep, 0.05 + up), 0.014, 0.010, "thatch", 60 + index, cuts=0) for index, (x, y, wide, deep, up) in enumerate(((-0.62, -0.60, 0.34, -0.16, 0.03), (-0.30, -0.98, 0.30, 0.10, 0.02), (0.30, -0.92, 0.32, 0.12, 0.03), (0.58, -0.62, 0.22, -0.20, 0.02), (0.05, -0.90, -0.26, -0.18, 0.02)))]
    stones = [sculpted([ball((side * 0.50, y, 0.06), (0.17, 0.20, 0.15), CLAY, "rock")], 0.05, 70, seed=40 + index) for index, (side, y) in enumerate(((-1, 0.05), (1, 0.20), (1, -0.30), (-1, -0.35)))]
    gnawed = [bone((0.34, -0.86, 0.10), (0.62, -0.96, 0.05), 0.020, 50), bone((-0.52, -0.86, 0.09), (-0.30, -0.70, 0.12), 0.016, 51)]
    return Prop([*all_moved(lying, (0, 0, 0), turned((0, 0, 7))), bedding, *wisps, *stones, *gnawed, skull((-0.26, 0.30, 0.34), 0.20, (0, 0, 30), False, 170, seed=52)], 512, mud=0.4, moss=0.2, shade_reach=0.5)


def thing(parts: list[Part], side: int = 128) -> Prop:
    """Something small enough to be carried off by a dog: he has it by the middle it was made about."""
    return Prop(parts, side, mud=0.0, moss=0.0, shade_reach=0.08, keeps_middle=True)


def boot() -> Prop:
    """An old boot on its side, its toe to the front, some of whoever was buried in it still showing at the top."""
    leather = [
        limb([(-0.27, 0.0, 0.062), (-0.10, 0.0, 0.056), (0.06, 0.01, 0.050), (0.17, 0.0, 0.056)], [(0.085, 0.062), (0.062, 0.054), (0.056, 0.048), (0.070, 0.052)], CLAY, "strap", (0, 1, 0)),
        ball((-0.345, 0.0, 0.062), (0.020, 0.066, 0.046), CLAY, "hollow"),
        limb([(0.18, 0.03, 0.054), (0.19, -0.08, 0.052), (0.18, -0.21, 0.046)], [(0.062, 0.050), (0.056, 0.050), (0.050, 0.040)], CLAY, "strap", melt=0.03),
        limb([(0.245, 0.05, 0.054), (0.250, -0.07, 0.052), (0.236, -0.24, 0.046)], [(0.014, 0.046), (0.013, 0.044), (0.012, 0.036)], CLAY, "dark_wood"),
    ]
    top = [bone((-0.30, 0.012, 0.07), (-0.47, 0.03, 0.085), 0.020, 4)]
    straps = [band(0.066, (x, 0.0, 0.055), 0.024, 0.010, ALONG, 9, 6 + index) for index, x in enumerate((-0.16, 0.10))]
    return thing([sculpted(leather, 0.024, 420, seed=1), *top, *straps])


def leg_bone() -> Prop:
    """A thigh's bone, knuckled at both ends."""
    knuckles = [ball((side * 0.285, y, 0.052), (0.052, 0.050, 0.048), CLAY, "bone", melt=0.03) for side in (-1, 1) for y in (-0.038, 0.040)]
    return thing([sculpted([limb([(-0.27, 0, 0.05), (-0.12, 0.006, 0.046), (0.12, 0.004, 0.046), (0.27, 0, 0.05)], [0.042, 0.029, 0.028, 0.042], CLAY, "bone"), *knuckles], 0.020, 260, seed=1)])


def horn() -> Prop:
    """A devil's horn, broken off at its root."""
    line = [(-0.30, 0.075, 0.080), (-0.12, 0.010, 0.066), (0.08, -0.015, 0.046), (0.24, -0.075, 0.032), (0.33, -0.19, 0.020)]
    return thing([_ridged(line, [0.080, 0.066, 0.047, 0.030, 0.008], 1, 8, 7), sculpted([ball((-0.315, 0.082, 0.082), (0.040, 0.078, 0.076), CLAY, "gore"), ball((-0.33, 0.04, 0.05), (0.03, 0.03, 0.04), CLAY, "gore", melt=0.03)], 0.026, 70, seed=2)])


def hand() -> Prop:
    """A devil's hand, torn off above its wrist, with ink on two of the fingers it wrote with."""
    inked = (1, 2)
    flesh = [limb([(-0.30, 0, 0.070), (-0.12, 0, 0.062), (0.04, 0, 0.056)], [0.068, 0.050, 0.046], CLAY, "meat"), ball((0.13, 0, 0.060), (0.100, 0.090, 0.044), CLAY, "meat", melt=0.03), ball((-0.33, 0, 0.070), (0.028, 0.060, 0.060), CLAY, "gore")]
    nails = []
    for index, (across, long, apart) in enumerate(((-0.072, 0.20, -0.055), (-0.026, 0.235, -0.015), (0.024, 0.235, 0.022), (0.068, 0.195, 0.065))):
        knuckle, tip = np.array((0.20, across, 0.066)), np.array((0.20 + long, across + apart, 0.030))
        middle = (knuckle + tip) / 2 + (0.0, 0.0, 0.050)
        flesh.append(limb([tuple(point.tolist()) for point in (knuckle, middle, tip)], [0.030, 0.026, 0.020], CLAY, "black_cloth" if index in inked else "meat", melt=0.008))
        nails.append(pole([tuple(tip.tolist()), (tip[0] + 0.045, tip[1] + apart * 0.2, 0.020), (tip[0] + 0.085, tip[1] + apart * 0.3, 0.004)], [0.017, 0.012, 0.002], "goat_horn", 5, seed=10 + index))
    flesh.append(limb([(0.06, -0.06, 0.056), (0.13, -0.15, 0.056), (0.20, -0.19, 0.036)], [0.032, 0.027, 0.020], CLAY, "meat", melt=0.02))
    nails.append(pole([(0.20, -0.19, 0.036), (0.25, -0.205, 0.022), (0.285, -0.205, 0.004)], [0.017, 0.012, 0.002], "goat_horn", 5, seed=15))
    return thing([sculpted(flesh, 0.022, 560, seed=1), *nails])


def ham() -> Prop:
    """A ham, by the bone that it hung from."""
    meat = [limb([(-0.06, 0, 0.058), (0.10, 0, 0.088), (0.26, 0, 0.10), (0.34, 0, 0.09)], [0.040, 0.082, 0.112, 0.070], CLAY, "meat"), limb([(-0.27, 0, 0.056), (-0.04, 0, 0.056)], [0.022, 0.026], CLAY, "bone", melt=0.012), ball((-0.285, 0.016, 0.056), (0.030, 0.026, 0.028), CLAY, "bone", melt=0.012), ball((-0.285, -0.018, 0.056), (0.030, 0.026, 0.028), CLAY, "bone", melt=0.012)]
    return thing([sculpted(meat, 0.028, 300, seed=1)])


def sausages() -> Prop:
    """Four of them on one string, thrown down in a bow."""
    knots = [(-0.40, -0.21, 0.040), (-0.25, -0.02, 0.040), (0.0, 0.03, 0.040), (0.25, -0.02, 0.040), (0.40, -0.21, 0.040)]
    links = []
    for first, last in zip(knots[:-1], knots[1:]):
        near, far = np.array(first), np.array(last)
        bow = np.array((0.0, 0.026, 0.0))
        links.append(limb([tuple((near + share * (far - near) + swell * bow).tolist()) for share, swell in ((0.05, 0), (0.28, 0.8), (0.72, 0.8), (0.95, 0))], [0.012, 0.040, 0.040, 0.012], CLAY, "meat"))
    string = [pole([(x - 0.05, y - low, 0.04), (x, y, 0.04), (x + 0.05, y - low, 0.04)], [0.010, 0.012, 0.010], "rope", 4, seed=10 + index) for index, (x, y, low) in enumerate(((-0.25, -0.02, 0.0), (0.0, 0.03, 0.006), (0.25, -0.02, 0.0)))]
    return thing([sculpted(links, 0.020, 420, seed=1), *string, pole([(-0.40, -0.21, 0.04), (-0.43, -0.27, 0.02)], [0.007, 0.005], "rope", 3, seed=2), pole([(0.40, -0.21, 0.04), (0.44, -0.26, 0.02)], [0.007, 0.005], "rope", 3, seed=3)])


def a_candlestick() -> Prop:
    """A church's candlestick, its candle gone."""
    return thing(all_moved(candlestick((0, 0, 0), 1.3, 1, "brass")[:1], (-0.30, 0, 0.143), ALONG))


def wooden_leg() -> Prop:
    """A peg for whoever lost theirs below the knee, its cup and its straps at the left."""
    peg = lathe([(0.0, 0.0), (0.028, 0.004), (0.030, 0.05), (0.026, 0.08), (0.036, 0.30), (0.050, 0.44), (0.088, 0.52), (0.096, 0.66), (0.080, 0.66), (0.066, 0.56), (0.0, 0.55)], "pale_wood", 9, (0.36, 0, 0.096), turned((0, -90, 0)), seed=1)
    ferrule = lathe([(0.0, -0.006), (0.034, 0.0), (0.035, 0.055), (0.028, 0.056)], "iron", 9, (0.36, 0, 0.096), turned((0, -90, 0)), seed=2)
    straps = [band(0.098, (-0.24, 0, 0.096), 0.030, 0.010, ALONG, 9, 3), beam((-0.24, -0.09, 0.08), (-0.20, -0.30, 0.015), 0.030, 0.010, "strap", 4, (0, 0, 1), cuts=0), beam((-0.26, 0.09, 0.08), (-0.36, 0.27, 0.015), 0.030, 0.010, "strap", 5, (0, 0, 1), cuts=0)]
    return thing([peg, ferrule, *straps])


def goose() -> Prop:
    """A roast goose, a leg of it gone already."""
    body = [ball((0.12, 0, 0.115), (0.19, 0.125, 0.115), CLAY, "hide"), limb([(-0.02, 0, 0.10), (-0.14, 0.01, 0.060), (-0.30, -0.05, 0.040), (-0.36, -0.14, 0.032)], [0.070, 0.036, 0.028, 0.030], CLAY, "hide", melt=0.04), limb([(0.20, -0.10, 0.13), (0.30, -0.15, 0.13), (0.38, -0.14, 0.12)], [0.060, 0.044, 0.020], CLAY, "hide", melt=0.02), limb([(0.02, 0.10, 0.12), (0.12, 0.15, 0.10), (0.21, 0.12, 0.09)], [0.030, 0.028, 0.018], CLAY, "hide", melt=0.02)]
    return thing([sculpted(body, 0.026, 460, seed=1), bone((0.37, -0.14, 0.12), (0.46, -0.125, 0.11), 0.014, 2), bone((0.22, 0.09, 0.13), (0.33, 0.13, 0.14), 0.014, 3)])


SHAPES: dict[str, Callable[[], Prop]] = {
    "dogs-den": den,
    "find-boot": boot,
    "find-bone": leg_bone,
    "find-horn": horn,
    "find-hand": hand,
    "find-ham": ham,
    "find-sausages": sausages,
    "find-candlestick": a_candlestick,
    "find-wooden-leg": wooden_leg,
    "find-goose": goose,
}
