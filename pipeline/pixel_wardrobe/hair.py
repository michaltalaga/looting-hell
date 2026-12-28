"""Hair and beards, in locks with dark between them."""
from collections.abc import Sequence
import numpy as np
from by_hand import line, tinted
from draped import within
from forms import Form, ball, both, hoop, limb
from heads import HEAD, both_marks, on_head, set_on
from paints import BEARD, HAIR, SKIN, STRAP
from stand import Mark, Sculpted, Stand

Lock = tuple[list[tuple[float, float, float]], list[float]]
"""A lock of hair on the left: the places it runs through, and how thick it is at each."""


def off_the_face(points: np.ndarray) -> np.ndarray:
    """How far points are past the hairline: in front of the ears and under the brow."""
    _, up, ahead = points.T
    return np.minimum(ahead - 0.015, 0.225 - 0.35 * ahead - up)


def cap(radii: tuple[float, float, float] = (0.121, 0.130, 0.142), *limits) -> Form:
    """Hair close on the skull, off the face."""
    return within(ball((0, 0.158, -0.025), radii, HEAD, HAIR), off_the_face, *limits)


def parting() -> list[Mark]:
    """The line where hair is parted, and those it is combed along from there."""
    combed = [line([(0.012, 0.285, ahead), (0.075, 0.262, ahead - 0.006), (0.122, 0.180, ahead - 0.020)], 0.008, HEAD, -1, (HAIR,)) for ahead in (0.055, 0.015, -0.030, -0.075, -0.115)]
    return [line([(0, 0.255, 0.095), (0, 0.292, 0.020), (0, 0.280, -0.080), (0, 0.200, -0.160)], 0.010, HEAD, -2, (HAIR,)), *both_marks(*combed)]


def locks(stand: Stand, left: list[Lock], middle: Sequence[Lock] = ()) -> tuple[list[Form], list[Mark]]:
    """Locks on both sides of the head, and those of its middle, every other one darker."""
    forms, marks = [], []
    for number, (way, thick) in enumerate([*left, *middle]):
        lock = limb(way, thick, HEAD, HAIR)
        sides = set_on(stand, both(lock) if number < len(left) else [lock])
        forms += sides
        marks += [tinted(form, -1 if number % 2 else 1, (HAIR,)) for form in sides if number % 4 != 2]
    return forms, marks


def matted(stand: Stand) -> Sculpted:
    """Long hair parted in the middle, hanging in lank locks beside the face and down the back."""
    beside = [
        ([(0.070, 0.225, 0.070), (0.102, 0.150, 0.074), (0.110, 0.050, 0.066), (0.098, -0.085, 0.088)], [0.018, 0.022, 0.021, 0.006]),
        ([(0.092, 0.220, 0.030), (0.120, 0.120, 0.044), (0.126, 0.000, 0.044), (0.124, -0.125, 0.066)], [0.022, 0.024, 0.023, 0.006]),
        ([(0.104, 0.200, -0.020), (0.130, 0.100, -0.006), (0.134, -0.020, 0.004), (0.122, -0.110, 0.022)], [0.024, 0.025, 0.024, 0.006]),
        ([(0.100, 0.190, -0.070), (0.124, 0.080, -0.056), (0.126, -0.040, -0.050), (0.120, -0.165, -0.036)], [0.026, 0.028, 0.026, 0.007]),
        ([(0.070, 0.190, -0.115), (0.092, 0.060, -0.112), (0.094, -0.060, -0.112), (0.086, -0.150, -0.096)], [0.028, 0.032, 0.030, 0.007]),
        ([(0.030, 0.190, -0.138), (0.040, 0.050, -0.140), (0.040, -0.070, -0.138), (0.034, -0.190, -0.118)], [0.028, 0.032, 0.030, 0.007]),
    ]
    forms, marks = locks(stand, beside)
    return Sculpted([*set_on(stand, [cap()]), *forms], [*on_head(stand, parting()), *marks])


def cropped(stand: Stand) -> Sculpted:
    """Hair hacked short, standing up in tufts."""
    tufts = []
    for turn, up, long in ((25, 38, 0.050), (75, 30, 0.042), (120, 34, 0.046), (165, 30, 0.044), (45, 62, 0.052), (110, 62, 0.050), (160, 58, 0.046), (0, 80, 0.054), (10, 50, 0.056)):
        side, high = np.radians(turn), np.radians(up)
        way = np.array([np.sin(side) * np.cos(high), np.sin(high), np.cos(side) * np.cos(high)])
        root = np.array([0, 0.160, -0.025]) + way * (0.108, 0.118, 0.126)
        tufts.append(limb([root, root + way * long + (0.010, 0.006, 0.004)], [0.026, 0.005], HEAD, HAIR))
    forms = set_on(stand, [cap((0.118, 0.128, 0.140), lambda points: 0.050 - points[:, 1]), *both(*tufts)])
    return Sculpted(forms, [tinted(form, 1, (HAIR,)) for form in forms[1::3]])


def braids(stand: Stand) -> Sculpted:
    """Hair parted into two braids as thick as ropes, down over the breast, each tied at its end."""
    links = []
    for link in range(8):
        x, up, ahead = 0.114 + 0.004 * link, 0.095 - 0.036 * link, 0.030 + 0.013 * link
        lean = 0.012 if link % 2 else -0.012
        links.append(limb([(x - 0.013, up + lean, ahead + 0.004), (x + 0.013, up - lean, ahead - 0.004)], [0.0225 - 0.0007 * link] * 2, HEAD, HAIR))
    tie, tail = ball((0.144, -0.195, 0.128), (0.024, 0.012, 0.024), HEAD, STRAP), limb([(0.144, -0.200, 0.128), (0.148, -0.262, 0.134)], [0.024, 0.007], HEAD, HAIR)
    forms = set_on(stand, [cap(), *both(*links, tie, tail)])
    return Sculpted(forms, [*on_head(stand, parting()), *(tinted(form, -1, (HAIR,)) for link in range(1, 8, 2) for form in forms[1 + 2 * link : 3 + 2 * link])])


def topknot(stand: Stand) -> Sculpted:
    """Shaved to the temples; what is left is combed back hard, bound in cord on the crown, and falls behind."""
    top = within(cap((0.113, 0.123, 0.135)), lambda points: 0.205 - points[:, 1] - 0.45 * np.maximum(0, -points[:, 2] - 0.05))
    shaved = Mark(ball((0, 0.175, -0.035), (0.150, 0.100, 0.150), HEAD, HAIR), (SKIN,), tone=-2)
    combed = [line([(x, 0.225, 0.090), (0.75 * x, 0.285, 0.020), (0.3 * x, 0.300, -0.050)], 0.0075, HEAD, tone, (HAIR,)) for x, tone in ((-0.070, 1), (-0.042, -2), (-0.014, 1), (0.018, -2), (0.046, 1), (0.072, -2))]
    bound = [hoop((0, up, -0.058), (0, 1, -0.10), (0.026, 0.026), 0.020, 0.015, HEAD, STRAP) for up in (0.293, 0.309)]
    core = limb([(0, 0.270, -0.055), (0, 0.330, -0.060)], [0.034, 0.024], HEAD, HAIR)
    tail = [
        limb([(0, 0.322, -0.060), (0.010, 0.372, -0.075), (0.016, 0.372, -0.130), (0.012, 0.300, -0.175)], [0.020, 0.024, 0.022, 0.005], HEAD, HAIR),
        limb([(0, 0.322, -0.060), (-0.020, 0.360, -0.066), (-0.034, 0.350, -0.115), (-0.030, 0.262, -0.165)], [0.018, 0.022, 0.020, 0.005], HEAD, HAIR),
        limb([(0, 0.322, -0.058), (0.026, 0.358, -0.040), (0.048, 0.352, -0.062)], [0.016, 0.016, 0.004], HEAD, HAIR),
        limb([(0, 0.322, -0.055), (-0.014, 0.366, -0.030), (-0.026, 0.376, -0.010)], [0.015, 0.014, 0.004], HEAD, HAIR),
    ]
    forms = set_on(stand, [top, core, *bound, *tail])
    return Sculpted(forms, [*on_head(stand, [shaved, *combed]), tinted(forms[4], 1, (HAIR,)), tinted(forms[7], 1, (HAIR,))])


def beard(stand: Stand) -> Sculpted:
    """A beard along the jaw that ends in ragged points on the breast, under a drooping moustache; cheeks and lips are bare."""
    jaw = limb([(0.103, 0.095, 0.000), (0.094, 0.040, 0.022), (0.074, -0.004, 0.052), (0.036, -0.030, 0.090), (0, -0.036, 0.102)], [(0.010, 0.016), (0.014, 0.019), (0.019, 0.022), (0.020, 0.021), (0.022, 0.021)], HEAD, BEARD)
    moustache = limb([(0.005, 0.045, 0.133), (0.030, 0.039, 0.124), (0.050, 0.014, 0.108), (0.054, -0.026, 0.098)], [0.0095, 0.0115, 0.0100, 0.0050], HEAD, BEARD)
    points = [
        ([(0.010, -0.034, 0.108), (0.012, -0.100, 0.124), (0.004, -0.178, 0.122)], [0.020, 0.018, 0.004]),
        ([(-0.016, -0.034, 0.106), (-0.022, -0.090, 0.122), (-0.020, -0.146, 0.128)], [0.020, 0.017, 0.004]),
        ([(0.040, -0.026, 0.090), (0.042, -0.080, 0.106), (0.032, -0.140, 0.114)], [0.020, 0.016, 0.004]),
        ([(-0.044, -0.024, 0.088), (-0.048, -0.074, 0.102), (-0.042, -0.118, 0.108)], [0.020, 0.016, 0.004]),
        ([(0.066, -0.008, 0.062), (0.066, -0.054, 0.078), (0.056, -0.096, 0.090)], [0.019, 0.015, 0.004]),
        ([(-0.068, -0.006, 0.060), (-0.070, -0.050, 0.074), (-0.062, -0.084, 0.086)], [0.019, 0.015, 0.004]),
    ]
    forms = set_on(stand, [*both(jaw, moustache), ball((0, -0.004, 0.112), (0.013, 0.010, 0.010), HEAD, BEARD), *(limb(way, thick, HEAD, BEARD) for way, thick in points)])
    return Sculpted(forms, [*(tinted(form, 1, (BEARD,)) for form in (forms[2], forms[3], forms[5], forms[8])), *(tinted(form, -1, (BEARD,)) for form in (forms[6], forms[7]))])
