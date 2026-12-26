"""What lasting injuries leave to be seen, for pixel art: a patch over a lost eye with the wound running out from under it, a
peg for a smashed leg, a hand bound into a lump. Each is a large sign in a colour that what lies round it hasn't, on the left."""
from collections.abc import Callable

import numpy as np
from clothes import along
from forms import Clay, Form, ball, limb, slab, unit
from heads import HEAD, set_on
from headwear import iron_mask
from paints import BLOOD, HIDE, IRON, STRAP, TIMBER, WOUND, WRAPS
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
    """A pale wooden peg out of a dark leather cup."""
    knee, down = stand.at("calf_l"), unit(stand.at("foot_l") - stand.at("calf_l"))
    tip = np.array((*(knee + down * (knee[1] / -down[1])),)) * (1, 0, 1) + (0, 0.026 * stand.size, 0)
    below = lambda metres: knee + down * metres * stand.size
    cup = limb([below(0.030), below(0.090), below(CUFF_END)], stand.metres(0.082, 0.080, 0.050), "calf_l", HIDE)
    band = limb([below(0.052), below(0.092)], stand.metres(0.090, 0.088), "calf_l", STRAP)
    peg = limb([below(CUFF_END - 0.03), tip], stand.metres(0.034, 0.028), "calf_l", TIMBER)
    return Sculpted([peg, cup, band])


def bound_hand(stand: Stand) -> Sculpted:
    """The fist wound into a pale lump, soaked through at the knuckles."""
    grip, wrist = stand.bones["socket_hand_l"][0], stand.at("hand_l")
    middle, turn = grip * 0.72 + wrist * 0.28, along(stand, "hand_l")
    lump = ball(middle, stand.metres(0.094, 0.106, 0.100), "hand_l", WRAPS, turn=turn)
    cuff = limb([stand.between("lowerarm_l", "hand_l", 0.55), stand.between("lowerarm_l", "hand_l", 0.95)], stand.metres(0.080, 0.074), "lowerarm_l", WRAPS)
    soaked = ball(middle + turn @ (0, 0.075, 0) * stand.size, stand.metres(0.095, 0.060, 0.100), "hand_l", BLOOD, turn=turn)
    gap = ball(stand.between("lowerarm_l", "hand_l", 0.86), stand.metres(0.100, 0.012, 0.100), "lowerarm_l", STRAP, turn=turn)
    return Sculpted([cuff, lump], [Mark(form, (WRAPS,)) for form in (soaked, gap)])
