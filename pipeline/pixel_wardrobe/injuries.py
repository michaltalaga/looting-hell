"""What lasting injuries leave to be seen, for pixel art: a patch over a lost eye with the wound running out from under it, a
peg for a smashed leg, a hand bound into a lump. Each is a large sign in a colour that what lies round it hasn't, on the left."""
from collections.abc import Callable

import numpy as np
from bare import along, wound
from by_hand import line, patches
from forms import Clay, Form, ball, limb, slab, unit
from heads import HEAD, set_on
from headwear import iron_mask
from paints import BLOOD, BRASS, HIDE, INSIDE, IRON, RUSTED, STRAP, TIMBER, WOUND, WRAPS
from stand import Mark, Sculpted, Stand

Head = Callable[[Stand], Sculpted]
"""How a head, or a mask over one, is sculpted."""

PATCH = (0.046, 0.042, 0.034)
"""A patch's radii: across, up, and out of the face."""
STRAP_HALF, STRAP_OFF, WOUND_OFF = 0.015, 0.011, 0.006
"""Half the width of what ties it on, and how far that and the wound lie off the head."""
STRAP_AXIS = unit((0.45, 1.0, 0.0))
"""What the strap goes round: it rises over the other eye."""
WIDEST = 0.118
"""The strap goes no farther out than this to a side, so that it runs under ears."""


def on_skin(form: Form, clay: Clay, off: float) -> Form:
    """What of a form lies on or under a head's skin, as far off it as this: laid on the head, whatever its shape."""
    return form.but(distance=lambda points: np.maximum(form.distance(points), clay.distance(points, 0.04) - off))


def patch(head: Head, paint: str = STRAP, wound: tuple[tuple[float, float, float], ...] = ()) -> Head:
    """A patch tied over a head's left eye, and the wound that took it, through these places along the head's axes."""

    def made(stand: Stand) -> Sculpted:
        bare = head(stand)
        clay, eye = Clay(bare.forms), np.array(bare.face.eyes)

        def tied(own: np.ndarray) -> np.ndarray:
            return np.maximum(np.abs((own - eye) @ STRAP_AXIS) - STRAP_HALF, np.abs(own[:, 0]) - WIDEST)

        strap = Form(tied, np.array((-0.16, -0.05, -0.22), np.float32), np.array((0.16, 0.30, 0.22), np.float32), (HEAD,), paint)
        forms = [on_skin(form, clay, STRAP_OFF) for form in set_on(stand, [strap])]
        if wound:
            forms = [on_skin(form, clay, WOUND_OFF) for form in set_on(stand, [limb(wound, [0.018] * len(wound), HEAD, WOUND)])] + forms
        return Sculpted([*forms, *set_on(stand, [ball(eye, PATCH, HEAD, paint)])])

    return made


def plated_mask(stand: Stand, mask: Head = iron_mask) -> Sculpted:
    """A black plate nailed over the slit that an iron mask's wearer saw through, blood run down from under it."""
    whole = mask(stand)
    clay, eye = Clay(whole.forms), np.array(whole.face.eyes)
    runs = limb([eye - (0, 0.010, 0), eye - (0.004, 0.125, 0.020)], [0.020, 0.014], HEAD, BLOOD)
    plate = slab(eye, (0.050, 0.034, 0.030), HEAD, STRAP, rounding=0.006)
    nails = [ball(eye + (side * 0.034, up * 0.019, 0.030), 0.012, HEAD, IRON) for side, up in ((-1, 1), (1, -1))]
    return Sculpted([*(on_skin(form, clay, WOUND_OFF) for form in set_on(stand, [runs])), *set_on(stand, [plate, *nails])])


CUFF_END = 0.165
"""How far under the knee the cup on a stump ends, in a man's metres."""


def peg_leg(stand: Stand) -> Sculpted:
    """A pale peg of turned wood, shod with iron, out of a dark leather cup that two straps hold."""
    knee, down = stand.at("calf_l"), unit(stand.at("foot_l") - stand.at("calf_l"))
    tip = np.array((*(knee + down * (knee[1] / -down[1])),)) * (1, 0, 1) + (0, 0.024 * stand.size, 0)
    below = lambda metres: knee + down * metres * stand.size
    share = lambda part: below(CUFF_END) + part * (tip - below(CUFF_END))
    cup = limb([below(0.026), below(0.090), below(CUFF_END)], stand.metres(0.080, 0.079, 0.050), "calf_l", HIDE)
    straps = [limb([below(at - 0.010), below(at + 0.010)], stand.metres(wide, wide), "calf_l", STRAP) for at, wide in ((0.048, 0.087), (0.108, 0.082))]
    buckle = ball(below(0.050) + np.array([0.030, 0, 0.082]) * stand.size, stand.metres(0.019, 0.019, 0.012), "calf_l", BRASS)
    peg = limb([below(CUFF_END - 0.03), share(0.10), share(0.22), share(0.34), tip], stand.metres(0.038, 0.034, 0.043, 0.032, 0.025), "calf_l", TIMBER)
    shoe = limb([share(0.86), tip - (0, 0.004, 0)], stand.metres(0.031, 0.030), "calf_l", RUSTED)
    grain = [line([share(0.05) + np.array([x, 0, 0.05]) * stand.size, share(0.80) + np.array([0.7 * x, 0, 0.05]) * stand.size], 0.0045 * stand.size, "calf_l", -2, (TIMBER,)) for x in (-0.014, 0.012)]
    return Sculpted([peg, shoe, cup, *straps, buckle], [patches(0.045, 0.40, 23, HIDE, (HIDE,), tone=-1), *grain])


def bound_hand(stand: Stand) -> Sculpted:
    """The fist wound into a pale lump, one turn over the other, soaked through at the knuckles."""
    grip, wrist = stand.bones["socket_hand_l"][0], stand.at("hand_l")
    middle, turn = grip * 0.72 + wrist * 0.28, along(stand, "hand_l")
    lump = ball(middle, stand.metres(0.080, 0.096, 0.086), "hand_l", WRAPS, turn=turn)
    knuckles = ball(middle + turn @ (0, 0.040, 0) * stand.size, stand.metres(0.074, 0.058, 0.080), "hand_l", WRAPS, turn=turn, melt=0.012)
    cuff = limb([stand.between("lowerarm_l", "hand_l", 0.50), stand.between("lowerarm_l", "hand_l", 0.80), stand.between("lowerarm_l", "hand_l", 0.98)], stand.metres(0.070, 0.062, 0.058), "lowerarm_l", WRAPS)
    soaked = ball(middle + turn @ (0, 0.075, 0) * stand.size, stand.metres(0.090, 0.056, 0.095), "hand_l", BLOOD, turn=turn)
    turns = [Mark(wound(stand, share, tilt, "lowerarm_l", "hand_l"), (WRAPS,), tone=tone) for share, tilt, tone in ((0.60, 0.35, -2), (0.72, -0.30, -2), (0.84, 0.30, -2), (0.96, -0.30, -3))]
    across = [Mark(slab(middle + turn @ (0, up, 0) * stand.size, stand.metres(0.120, 0.0045, 0.120), "hand_l", INSIDE, turn=turn @ leaning(lean), rounding=0.001), (WRAPS, BLOOD), tone=-2) for up, lean in ((-0.040, 0.45), (0.000, -0.40), (0.038, 0.45))]
    return Sculpted([cuff, lump, knuckles], [*turns, Mark(soaked, (WRAPS,)), Mark(patches(0.030, 0.42, 6).form, (BLOOD,), tone=-2), *across])


def leaning(turn: float) -> np.ndarray:
    """Axes leant this far to a side, in radians."""
    return np.array([[np.cos(turn), -np.sin(turn), 0], [np.sin(turn), np.cos(turn), 0], [0, 0, 1]])
