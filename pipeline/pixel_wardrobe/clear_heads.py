"""Heads that are clear from near: a woman's face with a jaw, a chin, cheekbones, lips and eyes set in shade, young or old, and the
iron mask over one. They are sculpted along the head's own axes, as in `heads.py`."""
from dataclasses import dataclass, replace

import headwear
from by_hand import line, patches
from forms import ball, both, limb
from heads import HEAD, set_on
from paints import EMBER, FLAME, HAIR, INSIDE, IRON, RUST, RUSTED, SKIN, SKIN_DARK, WOUND
from stand import Face, Mark, Sculpted, Stand

HEAD_LIFT = -0.045
"""How much higher than its joint a head is set, in metres: lower, as its chin is sculpted level with the joint and in full quality
lies under it, so a head set on the joint stands on a neck three times as long as there."""
CHIN_UNDER = 0.024
"""How far under where a head is set its chin and jaw reach, in metres."""
EYE_WHITE, EYE_INK, IRIS = "#d8c8ac", "#0e0706", "#6b7a5c"
FLESH = (SKIN, SKIN_DARK)
"""What of a face its lines and shades are drawn on."""


@dataclass(frozen=True)
class Features:
    """What tells one face from another, in metres."""

    jaw: float
    """Half the width of the jaw at its corners."""
    cheek: float
    """How round the cheeks are."""
    nose: tuple[float, float, float]
    """How far out its tip is, how low, and how thick."""
    lips: float
    """How full they are."""


YOUNG, OLD = Features(0.050, 0.034, (0.139, 0.069, 0.0145), 0.0090), Features(0.050, 0.026, (0.152, 0.060, 0.0185), 0.0050)


def face(stand: Stand, old: bool = False, scarred: bool = False) -> Sculpted:
    """A woman's bare head, its mood hard: brows drawn down over eyes in shade, and a shut mouth."""
    has = OLD if old else YOUNG
    out, low, thick = has.nose
    # The old go bald under a coif: their brows are bare skin in shade.
    brows = {"tone": -2} if old and not any(name.startswith("hair") for name in stand.worn) else {}
    clay = [
        ball((0, 0.160, -0.022), (0.106, 0.110, 0.128), HEAD, SKIN),
        ball((0, 0.108, 0.038), (0.084, 0.072, 0.080), HEAD, SKIN, melt=0.03),
        *both(ball((0.050, 0.078, 0.066), (0.036, has.cheek, 0.040), HEAD, SKIN, melt=0.035)),
        limb([(-has.jaw - 0.020, 0.062, 0.000), (-has.jaw, 0.012, 0.044), (0, -0.016, 0.086), (has.jaw, 0.012, 0.044), (has.jaw + 0.020, 0.062, 0.000)], [0.022, 0.024, 0.026, 0.024, 0.022], HEAD, SKIN, melt=0.032),
        ball((0, 0.024, 0.066), (0.050, 0.040, 0.050), HEAD, SKIN, melt=0.025),
        ball((0, -0.024, 0.101), (0.023, 0.018, 0.020), HEAD, SKIN, melt=0.014),
        limb([(0, 0.124, 0.110), (0, low + 0.012, out), (0, low, out - 0.012)], [0.0105, thick, thick - 0.002], HEAD, SKIN, melt=0.010),
        *both(ball((0.013, low + 0.001, out - 0.014), (0.009, 0.009, 0.012), HEAD, SKIN, melt=0.004), ball((0.104, 0.095, -0.014), (0.018, 0.034, 0.024), HEAD, SKIN)),
        ball((0, 0.029, 0.106), (0.026, 0.017, 0.015), HEAD, SKIN, melt=0.010),
        *(both(ball((0.045, 0.004, 0.056), (0.022, 0.026, 0.030), HEAD, SKIN, melt=0.02)) if old else []),
    ]
    marks = [
        *both_marks(Mark(ball((0.043, 0.110, 0.115), (0.031, 0.020, 0.050), HEAD, INSIDE), FLESH, tone=-1), Mark(ball((0.045, 0.092, 0.115), (0.022, 0.006, 0.050), HEAD, INSIDE), FLESH, tone=-1)),
        *both_marks(Mark(limb([(0.014, 0.131, 0.115), (0.048, 0.147, 0.110), (0.080, 0.138, 0.085)], [(0.030, 0.0065), (0.030, 0.0070), (0.030, 0.0045)], HEAD, HAIR, wide=(0, 0, 1)), FLESH, **brows)),
        *both_marks(Mark(ball((0.010, low - 0.012, out - 0.008), (0.006, 0.0055, 0.020), HEAD, INSIDE), FLESH, tone=-3)),
        Mark(ball((0, 0.036, 0.120), (0.021, has.lips * 0.85, 0.040), HEAD, SKIN_DARK), FLESH),
        Mark(ball((0, 0.021, 0.120), (0.019, has.lips, 0.040), HEAD, SKIN_DARK), FLESH),
        Mark(limb([(-0.031, 0.0245, 0.110), (-0.014, 0.0295, 0.118), (0, 0.0285, 0.120), (0.014, 0.0295, 0.118), (0.031, 0.0245, 0.110)], [(0.030, 0.0044), (0.030, 0.0060), (0.030, 0.0060), (0.030, 0.0060), (0.030, 0.0044)], HEAD, INSIDE, wide=(0, 0, 1)), FLESH),
        *(wrinkles() if old else []),
        *(scar() if scarred else []),
    ]
    return Sculpted(set_on(stand, clay), on_head(stand, marks), Face((0.043, 0.109, 0.103), (0.036, 0.021), EYE_INK, EYE_WHITE, IRIS))


def wrinkles() -> list[Mark]:
    """An old face's lines: across the brow, from the nose round the mouth, beside the eyes, and cheeks fallen in."""
    lines = [
        *both_marks(line([(0.024, 0.066, 0.125), (0.036, 0.042, 0.115), (0.036, 0.016, 0.105)], 0.006, HEAD, -1, FLESH), line([(0.080, 0.112, 0.085), (0.094, 0.118, 0.060)], 0.005, HEAD, -1, FLESH)),
        line([(-0.050, 0.178, 0.095), (0, 0.170, 0.115), (0.050, 0.178, 0.095)], 0.006, HEAD, -1, FLESH),
        line([(-0.042, 0.198, 0.090), (0, 0.191, 0.110), (0.042, 0.198, 0.090)], 0.006, HEAD, -1, FLESH),
    ]
    return [*lines, *both_marks(Mark(ball((0.062, 0.050, 0.085), (0.015, 0.026, 0.050), HEAD, INSIDE), FLESH, tone=-1))]


def third_eye(stand: Stand) -> Sculpted:
    """An eye open upright in the middle of the forehead, swollen round it, a black slit in its glow."""
    lids = [ball((side * 0.021, 0.196, 0.098), (0.013, 0.040, 0.020), HEAD, SKIN, melt=0.012) for side in (-1, 1)]
    almond = lambda wide, high, paint: ball((0, 0.196, 0.110), (wide, high, 0.060), HEAD, paint)
    marks = [Mark(almond(0.034, 0.044, INSIDE), FLESH, tone=-2), Mark(almond(0.023, 0.035, INSIDE), FLESH), Mark(almond(0.017, 0.028, FLAME), (INSIDE,)), Mark(almond(0.011, 0.017, EMBER), (FLAME,)), Mark(almond(0.0045, 0.015, INSIDE), (EMBER, FLAME))]
    return Sculpted(set_on(stand, lids), on_head(stand, marks))


def scar() -> list[Mark]:
    """A cut from the brow over the left eye down the cheek, sewn up with thick thread."""
    cut = [(0.034, 0.225, 0.085), (0.044, 0.150, 0.110), (0.052, 0.080, 0.110), (0.058, 0.020, 0.090)]
    stitches = [limb([(x - 0.013, up + 0.003, ahead), (x + 0.013, up - 0.003, ahead)], [0.0032, 0.0032], HEAD, INSIDE) for x, up, ahead in ((0.036, 0.205, 0.095), (0.041, 0.175, 0.105), (0.054, 0.066, 0.110), (0.057, 0.036, 0.100))]
    return [Mark(limb(cut, [(0.030, 0.0070)] * 4, HEAD, WOUND, wide=(0, 0, 1)), FLESH), *(Mark(form, (*FLESH, WOUND)) for form in stitches)]


def both_marks(*marks: Mark) -> list[Mark]:
    """Each mark, made on the left, on both sides."""
    return [replace(mark, form=form) for mark in marks for form in both(mark.form)]


def on_head(stand: Stand, marks: list[Mark]) -> list[Mark]:
    """Marks made along the head's axes, where the figure's head is."""
    return [replace(mark, form=form) for mark, form in zip(marks, set_on(stand, [mark.form for mark in marks]))]


def iron_mask(stand: Stand) -> Sculpted:
    """The iron face, with a guard for the chin, nailed round its rim and blotched with rust."""
    mask = headwear.iron_mask(stand)
    guard = ball((0, -0.022, 0.078), (0.082, 0.048, 0.066), HEAD, IRON, melt=0.02)
    nails = both(*(ball((x, up, ahead), 0.0085, HEAD, IRON) for x, up, ahead in ((0.050, 0.205, 0.112), (0.098, 0.150, 0.095), (0.104, 0.080, 0.095), (0.080, 0.005, 0.095))))
    rusty = [patches(0.055, 0.45, 3, RUSTED, (IRON,)), patches(0.040, 0.36, 8, RUST, (RUSTED,))]
    return replace(mask, forms=[*mask.forms, *set_on(stand, [guard, *nails])], marks=[*rusty, *mask.marks], face=replace(mask.face, eyes=(0.050, 0.118, 0.140)))
