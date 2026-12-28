"""People's heads for pixel art, clear from near: a face with a jaw, a chin, cheekbones, lips and eyes set in shade, young or old, a
woman's or a man's. Heads are sculpted along the head's own axes from its joint: to its left, up, and ahead."""
from dataclasses import dataclass, replace
from typing import Any

from by_hand import line
from forms import Form, ball, both, limb, placed
from paints import EMBER, FLAME, HAIR, INSIDE, SKIN, SKIN_DARK, WOUND
from stand import HEAD_SIZE, Face, Mark, Sculpted, Stand

HEAD = "head"
EYE_WHITE, EYE_INK, IRIS = "#d8c8ac", "#0e0706", "#6b7a5c"
FLESH = (SKIN, SKIN_DARK)
"""What of a face its lines and shades are drawn on."""


@dataclass(frozen=True)
class Features:
    """What tells one face from another, in metres along the head's axes."""

    jaw: tuple[float, float]
    """Half the width of the jaw at its corners, and how high they are."""
    chin: tuple[float, float, float]
    """Half its width, how low it is, and how far out."""
    cheeks: tuple[float, float]
    """How round they are, and how high."""
    nose: tuple[float, float, float]
    """How far out its tip is, how low, and how thick."""
    lips: tuple[float, float]
    """How full they are, and half the width of the mouth."""
    brows: tuple[float, float]
    """How thick they are, and how high."""
    ridge: float
    """How far the bone over the eyes stands out."""
    eyes: tuple[float, float]
    """How large each is."""


YOUNG_WOMAN = Features((0.050, 0.012), (0.023, -0.024, 0.101), (0.034, 0.078), (0.139, 0.069, 0.0145), (0.0090, 0.031), (0.0070, 0.147), 0.0, (0.036, 0.021))
OLD_WOMAN = replace(YOUNG_WOMAN, cheeks=(0.026, 0.078), nose=(0.152, 0.060, 0.0185), lips=(0.0050, 0.031))
YOUNG_MAN = Features((0.066, 0.000), (0.034, -0.033, 0.100), (0.022, 0.086), (0.152, 0.061, 0.0180), (0.0050, 0.035), (0.0105, 0.142), 0.016, (0.033, 0.017))
OLD_MAN = replace(YOUNG_MAN, jaw=(0.060, 0.004), cheeks=(0.018, 0.088), nose=(0.163, 0.053, 0.0205), lips=(0.0035, 0.033))


def features(stand: Stand, old: bool) -> Features:
    return (OLD_WOMAN if old else YOUNG_WOMAN) if stand.woman else (OLD_MAN if old else YOUNG_MAN)


def face(stand: Stand, old: bool = False, scarred: bool = False) -> Sculpted:
    """A bare head, its mood hard: brows drawn down over eyes in shade, and a shut mouth."""
    has = features(stand, old)
    (out, low, thick), (jaw, corner), (wide, under, ahead), (round_, cheek) = has.nose, has.jaw, has.chin, has.cheeks
    full, mouth = has.lips
    drawn, brow = has.brows
    # The old go bald under a coif: their brows are bare skin in shade.
    brows: dict[str, Any] = {"tone": -2} if old and not any(name.startswith(("hair", "beard")) for name in stand.worn) else {}
    clay = [
        ball((0, 0.160, -0.022), (0.106, 0.110, 0.128), HEAD, SKIN),
        ball((0, 0.108, 0.038), (0.084, 0.072, 0.080), HEAD, SKIN, melt=0.03),
        *both(ball((0.050, cheek, 0.066), (0.036, round_, 0.040), HEAD, SKIN, melt=0.035)),
        limb([(-jaw - 0.020, corner + 0.050, 0.000), (-jaw, corner, 0.044), (0, under + 0.008, ahead - 0.015), (jaw, corner, 0.044), (jaw + 0.020, corner + 0.050, 0.000)], [0.022, 0.024, 0.026, 0.024, 0.022], HEAD, SKIN, melt=0.032),
        ball((0, 0.024, 0.066), (0.050, 0.040, 0.050), HEAD, SKIN, melt=0.025),
        ball((0, under, ahead), (wide, 0.018, 0.020), HEAD, SKIN, melt=0.014),
        limb([(0, 0.124, 0.110), (0, low + 0.012, out), (0, low, out - 0.012)], [0.0105, thick, thick - 0.002], HEAD, SKIN, melt=0.010),
        *both(ball((0.013, low + 0.001, out - 0.014), (0.009, 0.009, 0.012), HEAD, SKIN, melt=0.004), ball((0.104, 0.095, -0.014), (0.018, 0.034, 0.024), HEAD, SKIN)),
        ball((0, 0.029, 0.106), (0.026, 0.017, 0.015), HEAD, SKIN, melt=0.010),
        *([limb([(-0.074, brow + 0.002, 0.082), (-0.036, brow - 0.004, 0.108), (0, brow - 0.006, 0.112), (0.036, brow - 0.004, 0.108), (0.074, brow + 0.002, 0.082)], [has.ridge * 0.8, has.ridge, has.ridge * 0.9, has.ridge, has.ridge * 0.8], HEAD, SKIN, melt=0.016)] if has.ridge else []),
        *(both(ball((0.045, 0.004, 0.056), (0.022, 0.026, 0.030), HEAD, SKIN, melt=0.02)) if old and stand.woman else []),
    ]
    marks = [
        *([] if stand.woman else rough(old)),
        *both_marks(Mark(ball((0.043, 0.110, 0.115), (0.031, 0.020, 0.050), HEAD, INSIDE), FLESH, tone=-1), Mark(ball((0.045, 0.092, 0.115), (0.022, 0.006, 0.050), HEAD, INSIDE), FLESH, tone=-1)),
        *both_marks(Mark(limb([(0.014, brow - 0.016, 0.115), (0.048, brow, 0.110), (0.080, brow - 0.009, 0.085)], [(0.040, 0.93 * drawn), (0.040, drawn), (0.040, 0.64 * drawn)], HEAD, HAIR, wide=(0, 0, 1)), FLESH, **brows)),
        *both_marks(Mark(ball((0.010, low - 0.012, out - 0.008), (0.006, 0.0055, 0.020), HEAD, INSIDE), FLESH, tone=-3)),
        Mark(ball((0, 0.036, 0.120), (0.68 * mouth, full * 0.85, 0.040), HEAD, SKIN_DARK), FLESH),
        Mark(ball((0, 0.021, 0.120), (0.61 * mouth, full, 0.040), HEAD, SKIN_DARK), FLESH),
        Mark(limb([(-mouth, 0.0245, 0.110), (-0.45 * mouth, 0.0295, 0.118), (0, 0.0285, 0.120), (0.45 * mouth, 0.0295, 0.118), (mouth, 0.0245, 0.110)], [(0.030, 0.0044), (0.030, 0.0060), (0.030, 0.0060), (0.030, 0.0060), (0.030, 0.0044)], HEAD, INSIDE, wide=(0, 0, 1)), FLESH),
        *(wrinkles() if old else []),
        *(scar() if scarred else []),
    ]
    return Sculpted(set_on(stand, clay), on_head(stand, marks), Face((0.043, 0.109, 0.103 if stand.woman else 0.110), has.eyes, EYE_INK, EYE_WHITE, IRIS))


def rough(old: bool) -> list[Mark]:
    """A man's face: hollow under the cheekbones, and, but for the old, unshaven round the mouth and along the jaw."""
    stubble = Mark(ball((0, -0.012, 0.075), (0.120, 0.058, 0.090), HEAD, INSIDE), FLESH, tone=-1)
    return [] if old else [*hollow_cheeks(), stubble]


def hollow_cheeks() -> list[Mark]:
    """A shade under each cheekbone, from the ear towards the mouth."""
    return both_marks(line([(0.092, 0.070, 0.050), (0.074, 0.054, 0.080), (0.058, 0.036, 0.096)], 0.0085, HEAD, -1, FLESH))


def wrinkles() -> list[Mark]:
    """An old face's lines: across the brow, from the nose round the mouth, beside the eyes, and cheeks fallen in."""
    lines = [
        *both_marks(line([(0.024, 0.066, 0.125), (0.036, 0.042, 0.115), (0.036, 0.016, 0.105)], 0.006, HEAD, -1, FLESH), line([(0.080, 0.112, 0.085), (0.094, 0.118, 0.060)], 0.005, HEAD, -1, FLESH)),
        line([(-0.050, 0.178, 0.095), (0, 0.170, 0.115), (0.050, 0.178, 0.095)], 0.006, HEAD, -1, FLESH),
        line([(-0.042, 0.198, 0.090), (0, 0.191, 0.110), (0.042, 0.198, 0.090)], 0.006, HEAD, -1, FLESH),
    ]
    return [*lines, *hollow_cheeks()]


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


def set_on(stand: Stand, forms: list[Form]) -> list[Form]:
    """Forms made along the head's axes, where the figure's head is."""
    return [placed(form, stand.head_at, HEAD_SIZE, stand.head_axes) for form in forms]


def on_head(stand: Stand, marks: list[Mark]) -> list[Mark]:
    """Marks made along the head's axes, where the figure's head is."""
    return [replace(mark, form=form) for mark, form in zip(marks, set_on(stand, [mark.form for mark in marks]))]


def both_marks(*marks: Mark) -> list[Mark]:
    """Each mark, made on the left, on both sides."""
    return [replace(mark, form=form) for mark in marks for form in both(mark.form)]
