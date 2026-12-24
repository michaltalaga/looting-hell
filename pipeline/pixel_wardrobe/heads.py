"""Heads for pixel art: large, with one thing about each that tells it apart at a glance. They are sculpted along the head's
own axes from its joint: to its left, up, and ahead."""
from forms import Form, ball, both, limb, placed
from paints import BLOOD, BONE, EMBER, FUR, HAIR, HORN, INSIDE, SKIN, SKIN_DARK, WOUND
from stand import HEAD_SIZE, Face, Mark, Sculpted, Stand

HEAD = "head"


def set_on(stand: Stand, forms: list[Form]) -> list[Form]:
    """Forms made along the head's axes, where the figure's head is."""
    return [placed(form, stand.bones[HEAD][0], HEAD_SIZE, stand.head_axes) for form in forms]


def human(stand: Stand, old: bool = False, scarred: bool = False) -> Sculpted:
    """A person's bare head: brow, cheeks, nose and jaw in few planes, with brows and a mouth that show."""
    jaw = 0.052 if old else 0.066
    clay = [
        ball((0, 0.150, -0.020), (0.112, 0.122, 0.135), HEAD, SKIN),
        ball((0, 0.080, 0.030), (0.092, 0.095, 0.095), HEAD, SKIN, melt=0.05),
        ball((0, 0.008, 0.060), (jaw, 0.045, 0.062), HEAD, SKIN, melt=0.04),
        limb([(0, 0.125, 0.118), (0, 0.066, 0.165 if old else 0.152)], [0.017, 0.026 if old else 0.023], HEAD, SKIN, melt=0.012),
        limb([(-0.075, 0.138, 0.090), (0, 0.140, 0.122), (0.075, 0.138, 0.090)], [0.016, 0.018, 0.016], HEAD, SKIN, melt=0.02),
        *both(ball((0.112, 0.095, -0.010), (0.022, 0.040, 0.028), HEAD, SKIN), *([ball((0.055, 0.030, 0.075), (0.028, 0.034, 0.035), HEAD, SKIN, melt=0.02)] if old else [])),
    ]
    marks = [
        *both(limb([(0.018, 0.142, 0.130), (0.084, 0.160, 0.110)], [0.014, 0.012], HEAD, HAIR)),
        ball((0, 0.022, 0.130), (0.038, 0.012, 0.060), HEAD, INSIDE),
        *(both(ball((0.066, 0.045, 0.110), (0.020, 0.040, 0.050), HEAD, SKIN_DARK)) if old else []),
    ]
    if scarred:
        marks.append(limb([(0.050, 0.225, 0.090), (0.074, 0.120, 0.110), (0.050, 0.005, 0.110)], [0.015, 0.015, 0.015], HEAD, WOUND))
    return Sculpted(set_on(stand, clay), [Mark(form, (SKIN, SKIN_DARK)) for form in set_on(stand, marks)], Face((0.044, 0.110, 0.125), (0.026, 0.030), "#0e0706"))


def skull(stand: Stand) -> Sculpted:
    """A bare skull: a great white dome, cheekbones, and a jaw of teeth."""
    clay = [
        ball((0, 0.150, -0.015), (0.115, 0.122, 0.135), HEAD, BONE),
        limb([(-0.085, 0.082, 0.060), (0, 0.090, 0.110), (0.085, 0.082, 0.060)], [0.026, 0.030, 0.026], HEAD, BONE, melt=0.03),
        ball((0, 0.045, 0.075), (0.058, 0.050, 0.060), HEAD, BONE, melt=0.03),
        ball((0, -0.010, 0.070), (0.062, 0.030, 0.058), HEAD, BONE),
    ]
    marks = [
        *both(ball((0.050, 0.112, 0.120), (0.036, 0.034, 0.070), HEAD, INSIDE), ball((0.082, 0.035, 0.080), (0.026, 0.030, 0.050), HEAD, INSIDE)),
        ball((0, 0.066, 0.150), (0.016, 0.022, 0.050), HEAD, INSIDE),
        ball((0, 0.016, 0.130), (0.060, 0.008, 0.080), HEAD, INSIDE),
        *both(ball((0.018, 0.018, 0.130), (0.006, 0.026, 0.050), HEAD, INSIDE)),
    ]
    return Sculpted(set_on(stand, clay), [Mark(form, (BONE,)) for form in set_on(stand, marks)], Face((0.050, 0.112, 0.128), (0.028, 0.028), "#d8401c"))


def pig(stand: Stand, scarred: bool = False) -> Sculpted:
    """A butchered pig's head: a long snout with its raw flat end, tusks, ears like torn leaves, small eyes deep under a scowl."""
    clay = [
        ball((0, 0.13, -0.02), (0.135, 0.135, 0.15), HEAD, SKIN),
        ball((0, 0.04, 0.0), (0.15, 0.095, 0.13), HEAD, SKIN, melt=0.05),
        limb([(0, 0.085, 0.06), (0, 0.065, 0.235)], [(0.095, 0.085), (0.078, 0.066)], HEAD, SKIN, melt=0.04),
        ball((0, 0.068, 0.245), (0.088, 0.074, 0.028), HEAD, SKIN_DARK),
        *both(
            limb([(0.02, 0.165, 0.125), (0.10, 0.205, 0.075)], [0.03, 0.028], HEAD, SKIN_DARK, melt=0.01),
            limb([(0.085, 0.205, -0.03), (0.175, 0.250, 0.0), (0.245, 0.165, 0.055)], [(0.026, 0.055), (0.026, 0.070), (0.010, 0.016)], HEAD, SKIN, wide=(0.35, 0.75, 0.35)),
            limb([(0.072, 0.02, 0.20), (0.105, 0.045, 0.225), (0.10, 0.095, 0.235)], [0.022, 0.019, 0.009], HEAD, BONE),
        ),
    ]
    marks = [
        Mark(ball((0, 0.0, 0.16), (0.10, 0.028, 0.16), HEAD, BLOOD), (SKIN, SKIN_DARK)),
        *(Mark(form, (SKIN, SKIN_DARK)) for form in both(ball((0.066, 0.140, 0.14), (0.040, 0.034, 0.07), HEAD, INSIDE), ball((0.036, 0.072, 0.28), (0.022, 0.030, 0.03), HEAD, INSIDE))),
        *(Mark(form, (SKIN,)) for form in both(ball((0.20, 0.20, 0.09), (0.060, 0.065, 0.065), HEAD, SKIN_DARK))),
        Mark(ball((-0.25, 0.16, 0.05), (0.04, 0.05, 0.08), HEAD, BLOOD), (SKIN, SKIN_DARK)),
        *(Mark(ball((x, -0.045, 0.05), (0.045, high, 0.2), HEAD, BLOOD), (SKIN,)) for x, high in ((-0.08, 0.05), (0.0, 0.08), (0.09, 0.045))),
    ]
    if scarred:
        marks.append(Mark(limb([(0.060, 0.260, 0.060), (0.100, 0.130, 0.120), (0.085, 0.010, 0.130)], [0.018, 0.018, 0.018], HEAD, WOUND), (SKIN, SKIN_DARK)))
    return Sculpted(set_on(stand, clay), [Mark(set_on(stand, [mark.form])[0], mark.on) for mark in marks], Face((0.062, 0.138, 0.13), (0.028, 0.028), "#f2c14a"))


def goat(stand: Stand, scarred: bool = False) -> Sculpted:
    """A goat's head: a long face hanging to a blunt muzzle, ears straight out, a beard, and tall horns swept back."""
    clay = [
        ball((0, 0.140, -0.015), (0.108, 0.115, 0.130), HEAD, FUR),
        limb([(0, 0.130, 0.070), (0, 0.060, 0.150), (0, 0.005, 0.195)], [(0.086, 0.076), (0.066, 0.060), (0.056, 0.048)], HEAD, FUR, melt=0.04),
        limb([(0, -0.030, 0.150), (0, -0.090, 0.150), (0, -0.150, 0.125)], [0.036, 0.034, 0.008], HEAD, FUR),
        limb([(0, 0.060, -0.010), (0, -0.085, 0.000)], [0.108, 0.118], HEAD, FUR, melt=0.04),
        *both(
            limb([(0.085, 0.150, -0.020), (0.165, 0.150, 0.000), (0.245, 0.115, 0.010)], [(0.020, 0.030), (0.020, 0.044), (0.008, 0.014)], HEAD, FUR, wide=(0, 0.3, 1)),
            limb([(0.045, 0.225, 0.020), (0.065, 0.330, 0.000), (0.110, 0.430, -0.060), (0.170, 0.480, -0.140)], [0.036, 0.034, 0.026, 0.008], HEAD, HORN),
        ),
    ]
    marks = [
        ball((0, 0.000, 0.235), (0.050, 0.030, 0.035), HEAD, INSIDE),
        ball((0, -0.028, 0.190), (0.075, 0.009, 0.060), HEAD, INSIDE),
        *both(ball((0.070, 0.130, 0.095), (0.030, 0.030, 0.050), HEAD, INSIDE), ball((0.180, 0.135, 0.050), (0.055, 0.022, 0.045), HEAD, SKIN_DARK)),
    ]
    if scarred:
        marks.append(limb([(0.060, 0.235, 0.070), (0.085, 0.130, 0.090), (0.050, 0.020, 0.165)], [0.017, 0.017, 0.015], HEAD, WOUND))
    rings = both(*(ball(at, (0.060, 0.010, 0.060), HEAD, INSIDE) for at in ((0.055, 0.285, 0.010), (0.080, 0.365, -0.015), (0.115, 0.430, -0.060))))
    return Sculpted(set_on(stand, clay), [*(Mark(form, (FUR,)) for form in set_on(stand, marks)), *(Mark(form, (HORN,)) for form in set_on(stand, rings))], Face((0.066, 0.130, 0.105), (0.028, 0.024), "#f0b23a"))


def horns(stand: Stand) -> Sculpted:
    """A ram's horns: up out of the brow, round behind the ears and forward to a point."""
    horn = limb([(0.062, 0.215, 0.050), (0.115, 0.300, 0.020), (0.185, 0.290, -0.040), (0.205, 0.190, -0.050), (0.180, 0.125, 0.030)], [0.036, 0.036, 0.034, 0.028, 0.008], HEAD, HORN)
    rings = [ball(at, (0.013, 0.060, 0.060), HEAD, INSIDE) for at in ((0.110, 0.290, 0.020), (0.160, 0.305, -0.015))]
    return Sculpted(set_on(stand, both(horn)), [Mark(form, (HORN,)) for form in set_on(stand, both(*rings))])


def third_eye(stand: Stand) -> Sculpted:
    """A burning eye open in the middle of the forehead, in a black slit."""
    slit, eye = ball((0, 0.205, 0.110), (0.030, 0.036, 0.060), HEAD, INSIDE), ball((0, 0.205, 0.110), (0.016, 0.026, 0.060), HEAD, EMBER)
    return Sculpted([], [Mark(form, on) for form, on in zip(set_on(stand, [slit, eye]), ((SKIN,), (INSIDE,)))])
