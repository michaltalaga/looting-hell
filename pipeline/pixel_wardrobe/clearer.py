"""The wardrobe's pieces for pixel art that is seen from near too, as before the gate of Hell: a head with a jaw and a chin,
set clear of a thinner neck, and clothes that show how they are worn. Whatever isn't here is sculpted as for a battle."""
from collections.abc import Callable
from dataclasses import replace
from functools import partial

import clothes
import headwear
from clothes import FRONT, NECK, along, toward
from draped import stripe
from forms import Form, ball, both, hoop, limb, slab
from heads import HEAD, set_on
from injuries import patch, plated_mask
from paints import BOOT, HAIR, HIDE, INSIDE, IRON, LEATHER, SCARF, SKIN, SKIN_DARK, STRAP, WOUND
from pieces import FACE_WOUND, PIECES
from stand import Face, Mark, Sculpted, Stand

HEAD_LIFT = 0.024
"""How much higher than its joint a head is set, in metres: as large as heads are for pixel art, it would hide the neck."""
EYE_WHITE = "#d8c8ac"
Piece = Callable[[Stand], Sculpted]


def human(stand: Stand, old: bool = False, scarred: bool = False) -> Sculpted:
    """A person's bare head: brow, cheekbones, a jaw that runs from under the ears to a chin, and a nose."""
    # An old one's jaw is narrower, their cheeks fallen in and their nose longer.
    jaw, cheek, nose, wing = (0.054, 0.082, 0.166, 0.025) if old else (0.066, 0.092, 0.154, 0.022)
    clay = [
        ball((0, 0.158, -0.022), (0.110, 0.114, 0.132), HEAD, SKIN),
        ball((0, 0.090, 0.038), (cheek, 0.070, 0.084), HEAD, SKIN, melt=0.03),
        limb([(-jaw - 0.012, 0.050, -0.004), (-jaw, 0.006, 0.032), (0, -0.026, 0.084), (jaw, 0.006, 0.032), (jaw + 0.012, 0.050, -0.004)], [0.026, 0.030, 0.034, 0.030, 0.026], HEAD, SKIN, melt=0.018),
        ball((0, 0.018, 0.060), (jaw, 0.042, 0.058), HEAD, SKIN, melt=0.02),
        ball((0, -0.030, 0.104), (0.034, 0.024, 0.024), HEAD, SKIN, melt=0.012),
        limb([(0, 0.128, 0.114), (0, 0.070, nose), (0, 0.054, 0.112)], [0.016, wing, 0.022], HEAD, SKIN, melt=0.010),
        limb([(-0.078, 0.140, 0.088), (0, 0.142, 0.122), (0.078, 0.140, 0.088)], [0.017, 0.019, 0.017], HEAD, SKIN, melt=0.014),
        *both(ball((0.108, 0.095, -0.014), (0.022, 0.040, 0.028), HEAD, SKIN), *([ball((0.058, 0.020, 0.066), (0.024, 0.036, 0.032), HEAD, SKIN, melt=0.02)] if old else [])),
    ]
    marks = [
        # As deep as the brow is round, or the cut to few triangles leaves gaps in them.
        *both(limb([(0.018, 0.142, 0.120), (0.084, 0.160, 0.102)], [(0.030, 0.014), (0.030, 0.012)], HEAD, HAIR, wide=(0, 0, 1))),
        ball((0, -0.004, 0.135), (0.028, 0.009, 0.040), HEAD, SKIN_DARK),
        ball((0, 0.018, 0.120), (0.044, 0.0105, 0.070), HEAD, INSIDE),
        *(both(ball((0.066, 0.045, 0.110), (0.020, 0.040, 0.050), HEAD, SKIN_DARK)) if old else []),
    ]
    if scarred:
        marks.append(limb([(0.050, 0.225, 0.090), (0.072, 0.120, 0.098), (0.056, 0.005, 0.082)], [0.015, 0.018, 0.016], HEAD, WOUND))
    return Sculpted(set_on(stand, clay), [Mark(form, (SKIN, SKIN_DARK)) for form in set_on(stand, marks)], Face((0.045, 0.108, 0.125), (0.034, 0.028), "#0e0706", EYE_WHITE))


def iron_mask(stand: Stand) -> Sculpted:
    """The iron face, with a guard for the chin."""
    mask = headwear.iron_mask(stand)
    guard = ball((0, -0.022, 0.078), (0.082, 0.048, 0.066), HEAD, IRON, melt=0.02)
    return replace(mask, forms=[*mask.forms, *set_on(stand, [guard])])


def neck(stand: Stand) -> list[Form]:
    """A bare neck, thinner than the jaw above it."""
    thick = 0.060 + 0.014 * stand.stout
    return [limb([stand.at("spine_03", 0, 0.235, -0.015), stand.at("neck_01", 0, 0.02, -0.012), stand.at("head", 0, 0.05, -0.022)], stand.metres(0.115, thick + 0.006, thick), NECK, SKIN, melt=0.02)]


def on_neck(piece: Piece) -> Piece:
    """A garment with this neck coming out of it, where it had a neck."""

    def made(stand: Stand) -> Sculpted:
        whole = piece(stand)
        rest = [form for form in whole.forms if form.bones != NECK]
        return whole if len(rest) == len(whole.forms) else replace(whole, forms=[*rest, *neck(stand)])

    return made


def scarf(stand: Stand) -> Sculpted:
    """A thick scarf wound close round the neck, one end hanging down the breast."""
    loose = clothes.scarf(stand)
    wound = hoop(stand.at("neck_01", 0, -0.004, 0.0), (0, 1, 0.22), stand.metres(0.098, 0.094), 0.070 * stand.size, 0.078 * stand.size, ("neck_01", "spine_03"), SCARF)
    return replace(loose, forms=[wound, *loose.forms[1:]])


def boots(stand: Stand) -> Sculpted:
    """Heavy boots to the middle of the shin, narrow at the ankle, with a heel, a sole and a turned-down top."""
    shaft = limb([stand.between("calf_l", "foot_l", 0.40), stand.between("calf_l", "foot_l", 0.72), stand.at("foot_l", 0, 0.02, -0.005)], stand.metres(0.088, 0.074, 0.062), ("calf_l", "foot_l"), BOOT)
    top = ball(stand.between("calf_l", "foot_l", 0.40), stand.metres(0.104, 0.104, 0.052), "calf_l", HIDE, turn=along(stand, "calf_l")[:, [0, 2, 1]])
    foot = ball(stand.between("foot_l", "ball_l", 0.75, 0, 0.022 / stand.size, 0), stand.metres(0.070, 0.062, 0.135), ("foot_l", "ball_l"), BOOT, turn=toward(stand), melt=0.03)
    heel = ball(stand.at("foot_l", 0, -0.035, -0.030), stand.metres(0.058, 0.060, 0.058), "foot_l", BOOT, melt=0.02)
    sole = slab(stand.between("foot_l", "ball_l", 0.62, 0, -0.030, 0), stand.metres(0.072, 0.016, 0.165), ("foot_l", "ball_l"), STRAP, turn=toward(stand), rounding=0.012)
    return Sculpted(both(shaft, top, foot, heel, sole))


def apron(stand: Stand) -> Sculpted:
    """The butcher's apron, tied round the waist and hanging in folds from there, or it would be a tube from the breast to the knees."""
    plain, fat = clothes.apron(stand), stand.stout
    tie = hoop(stand.at("spine_01", 0, 0.015, 0.03 + 0.03 * fat), (0, 1, 0), stand.metres(0.182 + 0.082 * fat, 0.158 + 0.108 * fat), 0.034 * stand.size, 0.036 * stand.size, ("pelvis", "spine_01"), STRAP)
    folds = [stripe(stand.at("spine_01", x, -0.03), stand.at("pelvis", 1.35 * x, low), 0.020 * stand.size, "pelvis", HIDE) for x, low in ((-0.115, -0.33), (-0.035, -0.22), (0.045, -0.36), (0.125, -0.26))]
    # What is painted on the leather is painted on its folds too.
    painted = [replace(mark, on=(*mark.on, HIDE)) if LEATHER in mark.on else mark for mark in plain.marks]
    return Sculpted([*plain.forms, *([] if "belt" in stand.worn else [tie])], [*(Mark(form, (LEATHER,), FRONT) for form in folds), *painted])


HEADS = {
    "head-young": human,
    "head-young-scarred": partial(human, scarred=True),
    "head-old": partial(human, old=True),
    "head-old-scarred": partial(human, old=True, scarred=True),
}
SHAPES: dict[str, Piece] = {
    **HEADS,
    "mask-iron": iron_mask,
    "tunic": on_neck(clothes.tunic),
    "dress": on_neck(clothes.dress),
    "scarf": scarf,
    "boots": boots,
    "wraps-feet": partial(clothes.foot_wraps, shape=boots),
    "apron": apron,
    "patch-young": patch(human, wound=FACE_WOUND),
    "patch-old": patch(partial(human, old=True), wound=FACE_WOUND),
    "patch-mask": partial(plated_mask, mask=iron_mask),
}
CLEARER = {name: (SHAPES.get(name, shapes), paint) for name, (shapes, paint) in PIECES.items()}
"""Each piece's shapes and the paint that takes its dye, as `PIECES` has them."""
