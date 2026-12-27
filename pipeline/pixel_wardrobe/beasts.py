"""The heads that demons wear over people's bodies, for pixel art: a butchered pig's, a black goat's, and a ram's horns."""
from collections.abc import Sequence

import numpy as np
from by_hand import line, patches
from draped import within
from forms import Form, ball, both, facing, limb, slab, smooth
from heads import HEAD, both_marks, on_head, set_on
from paints import BLOOD, BONE, FUR, HORN, INSIDE, SKIN, SKIN_DARK, WOUND
from stand import Face, Mark, Sculpted, Stand

HIDE = (SKIN, SKIN_DARK)
"""What of a pig's head its lines and wounds are drawn on."""
Way = Sequence[tuple[float, float, float]]


def ridged(way: Way, thick: Sequence[float], count: int) -> tuple[Form, list[Mark]]:
    """A horn grown in rings along this way, dark between them, and the rings' marks."""
    middle = smooth(np.array(way, np.float32), 8)
    steps = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(middle, axis=0), axis=1))])
    radii = np.interp(np.linspace(0, 1, len(middle)), np.linspace(0, 1, len(thick)), thick)
    share = steps / steps[-1]
    swell = 1 + 0.13 * np.cos(2 * np.pi * count * share) * (share < 0.86)
    rings = []
    for ring in range(count):
        at = (ring + 0.5) / count
        if at < 0.84:
            place = np.array([np.interp(at, share, middle[:, axis]) for axis in range(3)])
            next_ = np.array([np.interp(min(at + 0.03, 1), share, middle[:, axis]) for axis in range(3)])
            wide = 1.6 * float(np.interp(at, share, radii))
            rings.append(Mark(slab(place, (wide, 0.0045, wide), HEAD, INSIDE, turn=facing(next_ - place), rounding=0.002), (HORN,), tone=-2))
    return limb(middle, (radii * swell).tolist(), HEAD, HORN, rounds=0), rings


def pig(stand: Stand, scarred: bool = False) -> Sculpted:
    """A butchered pig's head pulled over its bearer's own: a long snout with a flat raw end, wrinkled above, small tusks, ears torn and
    folded, small eyes deep under a scowl, and coarse stitches where it was cut."""
    clay = [
        ball((0, 0.150, -0.022), (0.114, 0.116, 0.132), HEAD, SKIN),
        ball((0, 0.072, 0.010), (0.112, 0.096, 0.110), HEAD, SKIN, melt=0.04),
        limb([(0, 0.108, 0.060), (0, 0.080, 0.140), (0, 0.066, 0.212)], [(0.074, 0.072), (0.058, 0.054), (0.056, 0.050)], HEAD, SKIN, melt=0.035),
        ball((0, 0.066, 0.222), (0.066, 0.056, 0.018), HEAD, SKIN_DARK),
        limb([(0, 0.010, 0.050), (0, 0.000, 0.120), (0, 0.004, 0.176)], [(0.060, 0.030), (0.046, 0.024), (0.034, 0.018)], HEAD, SKIN, melt=0.02),
        *both(
            ball((0.074, 0.030, 0.044), (0.036, 0.040, 0.046), HEAD, SKIN, melt=0.03),
            limb([(0.012, 0.142, 0.118), (0.046, 0.158, 0.106), (0.086, 0.158, 0.070)], [0.012, 0.017, 0.012], HEAD, SKIN, melt=0.012),
            limb([(0.040, 0.026, 0.168), (0.062, 0.034, 0.186), (0.066, 0.066, 0.192)], [0.0125, 0.0105, 0.0035], HEAD, BONE),
        ),
        limb([(0.066, 0.222, -0.030), (0.112, 0.288, -0.018), (0.136, 0.290, 0.030), (0.140, 0.232, 0.066)], [(0.014, 0.036), (0.013, 0.048), (0.012, 0.042), (0.006, 0.010)], HEAD, SKIN, wide=(0.5, 0.1, -0.8)),
        limb([(-0.066, 0.222, -0.030), (-0.122, 0.276, -0.020), (-0.176, 0.262, 0.010), (-0.200, 0.212, 0.030)], [(0.014, 0.036), (0.013, 0.046), (0.012, 0.036), (0.006, 0.008)], HEAD, SKIN, wide=(-0.3, 0.4, -0.8)),
    ]
    clay[-2] = within(clay[-2], lambda points: -ball((0.150, 0.262, 0.046), (0.020, 0.017, 0.050), HEAD, SKIN).distance(points))
    folds = [line([(-0.040, up, ahead), (0, up + 0.012, ahead + 0.012), (0.040, up, ahead)], 0.006, HEAD, -2, HIDE) for up, ahead in ((0.112, 0.160), (0.120, 0.138), (0.130, 0.116))]
    stitched = [(-0.030, 0.250, 0.070), (-0.052, 0.190, 0.100), (-0.082, 0.110, 0.088), (-0.092, 0.050, 0.070)]
    stitches = [limb([(x - 0.013, up + 0.004, ahead), (x + 0.013, up - 0.004, ahead)], [(0.030, 0.0034)] * 2, HEAD, INSIDE, wide=(0, 0, 1)) for x, up, ahead in ((-0.036, 0.232, 0.080), (-0.047, 0.202, 0.095), (-0.064, 0.156, 0.098), (-0.080, 0.112, 0.090), (-0.088, 0.076, 0.080))]
    marks = [
        patches(0.050, 0.34, 27, SKIN_DARK, (SKIN,)),
        *both_marks(Mark(ball((0.047, 0.128, 0.118), (0.030, 0.019, 0.050), HEAD, INSIDE), HIDE, tone=-3)),
        *both_marks(Mark(ball((0.024, 0.070, 0.244), (0.013, 0.018, 0.022), HEAD, INSIDE), HIDE)),
        *both_marks(line([(0.046, 0.030, 0.150), (0.062, 0.022, 0.110), (0.076, 0.034, 0.066)], 0.009, HEAD, -3, HIDE)),
        *folds,
        Mark(limb(stitched, [(0.030, 0.0050)] * 4, HEAD, WOUND, wide=(0, 0, 1)), HIDE),
        *(Mark(form, (*HIDE, WOUND)) for form in stitches),
        Mark(ball((0.006, 0.026, 0.226), (0.030, 0.022, 0.030), HEAD, BLOOD), HIDE),
        *(Mark(limb([(x, 0.034, 0.200), (x, low, 0.150)], [(0.060, 0.0085), (0.060, 0.0060)], HEAD, BLOOD, wide=(0, 0, 1)), HIDE) for x, low in ((-0.012, -0.020), (0.016, -0.034))),
        Mark(ball((-0.196, 0.214, 0.028), (0.020, 0.024, 0.030), HEAD, BLOOD), HIDE),
        *(Mark(ball((x, -0.030, 0.030), (0.030, high, 0.150), HEAD, BLOOD), HIDE) for x, high in ((-0.070, 0.026), (-0.010, 0.040), (0.056, 0.024))),
    ]
    if scarred:
        marks.append(Mark(limb([(0.050, 0.250, 0.050), (0.060, 0.130, 0.110), (0.078, 0.030, 0.090)], [(0.040, 0.010)] * 3, HEAD, WOUND, wide=(0, 0, 1)), HIDE))
    return Sculpted(set_on(stand, clay), on_head(stand, marks), Face((0.047, 0.128, 0.110), (0.024, 0.018), "#f2c14a"))


def goat(stand: Stand, scarred: bool = False) -> Sculpted:
    """A black goat's head: a long wrinkled face hanging to a blunt muzzle, ears that droop, a beard in locks, and ridged horns swept back."""
    beard = [
        ([(0.000, -0.040, 0.132), (0.002, -0.100, 0.138), (0.000, -0.176, 0.118)], [0.024, 0.019, 0.004]),
        ([(0.026, -0.030, 0.108), (0.030, -0.090, 0.112), (0.022, -0.146, 0.100)], [0.022, 0.017, 0.004]),
        ([(-0.026, -0.030, 0.106), (-0.032, -0.084, 0.110), (-0.028, -0.132, 0.096)], [0.022, 0.017, 0.004]),
        ([(0.052, 0.000, 0.060), (0.060, -0.060, 0.066), (0.052, -0.120, 0.064)], [0.026, 0.021, 0.005]),
        ([(-0.052, 0.000, 0.058), (-0.062, -0.054, 0.064), (-0.056, -0.108, 0.060)], [0.026, 0.021, 0.005]),
    ]
    # The fur runs on down a neck that nothing is wound round.
    bare = 0.0 if "scarf" in stand.worn else 0.030
    left, rings = ridged([(0.036, 0.218, 0.020), (0.052, 0.320, 0.010), (0.086, 0.420, -0.050), (0.136, 0.466, -0.140), (0.176, 0.440, -0.206)], [0.031, 0.029, 0.024, 0.016, 0.005], 13)
    clay = [
        ball((0, 0.146, -0.022), (0.100, 0.106, 0.122), HEAD, FUR),
        limb([(0, 0.150, 0.060), (0, 0.092, 0.128), (0, 0.026, 0.176)], [(0.072, 0.066), (0.050, 0.050), (0.042, 0.038)], HEAD, FUR, melt=0.035),
        limb([(0, 0.044, 0.050), (0, 0.002, 0.110), (0, -0.018, 0.156)], [(0.058, 0.034), (0.040, 0.024), (0.028, 0.017)], HEAD, FUR, melt=0.015),
        limb([(0, 0.060, -0.020), (0, -0.075 - bare, -0.022)], [0.088, 0.088 + bare / 3], HEAD, FUR, melt=0.03),
        *both(
            limb([(0.020, 0.156, 0.108), (0.058, 0.166, 0.092), (0.090, 0.150, 0.050)], [0.012, 0.016, 0.012], HEAD, FUR, melt=0.012),
            limb([(0.084, 0.158, -0.022), (0.140, 0.150, 0.000), (0.182, 0.090, 0.022), (0.190, 0.030, 0.034)], [(0.014, 0.018), (0.014, 0.034), (0.012, 0.032), (0.005, 0.008)], HEAD, FUR, wide=(0.3, 0.1, -1)),
        ),
        *(limb(way, thick, HEAD, FUR) for way, thick in beard),
    ]
    clay = set_on(stand, clay)
    locks = clay[-len(beard):]
    wrinkles = [line([(-0.034, up, ahead), (0, up + 0.010, ahead + 0.016), (0.034, up, ahead)], 0.006, HEAD, tone, (FUR,)) for up, ahead, tone in ((0.126, 0.128, 1), (0.112, 0.140, -2), (0.098, 0.150, 1), (0.084, 0.158, -2), (0.070, 0.166, 1))]
    marks = [
        *both_marks(Mark(ball((0.056, 0.130, 0.102), (0.028, 0.020, 0.040), HEAD, INSIDE), (FUR,))),
        *both_marks(Mark(ball((0.018, 0.036, 0.212), (0.0095, 0.0120, 0.030), HEAD, INSIDE), (FUR,))),
        *both_marks(line([(0.000, 0.006, 0.205), (0.030, 0.002, 0.180), (0.046, 0.012, 0.130)], 0.009, HEAD, -4, (FUR,))),
        *both_marks(line([(0.030, 0.100, 0.150), (0.046, 0.060, 0.140), (0.048, 0.020, 0.120)], 0.007, HEAD, 1, (FUR,))),
        *both_marks(Mark(ball((0.166, 0.112, 0.040), (0.034, 0.052, 0.024), HEAD, INSIDE), (FUR,), (0, 0, 1), tone=-3)),
        *wrinkles,
        *both_marks(*rings),
    ]
    if scarred:
        marks.append(Mark(limb([(0.050, 0.236, 0.060), (0.066, 0.130, 0.090), (0.044, 0.030, 0.150)], [0.010, 0.010, 0.008], HEAD, WOUND), (FUR,)))
    shades = [Mark(form, (FUR,), tone=tone) for form, tone in zip(locks, (1, -1, -1, 1, 1))]
    return Sculpted([*clay, *set_on(stand, both(left))], [*on_head(stand, marks), *shades], Face((0.056, 0.130, 0.106), (0.026, 0.020), "#f0a52a"))


def horns(stand: Stand) -> Sculpted:
    """A ram's horns: up out of the brow, round behind the ears and forward to a point."""
    horn, rings = ridged([(0.056, 0.214, 0.050), (0.092, 0.288, 0.030), (0.158, 0.302, -0.014), (0.206, 0.236, -0.036), (0.202, 0.150, -0.008), (0.176, 0.112, 0.046)], [0.031, 0.031, 0.028, 0.023, 0.016, 0.004], 15)
    return Sculpted(set_on(stand, both(horn)), on_head(stand, both_marks(*rings)))
