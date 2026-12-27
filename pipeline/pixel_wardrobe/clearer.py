"""The wardrobe's pieces for pixel art that is seen from near too, as before the gate of Hell, in the build of Mad Meg's band.
Whatever isn't here is sculpted as for a battle."""
from collections.abc import Callable
from functools import partial

import clear_armour
import clear_body
import clear_clothes
import clear_headwear
from clear_heads import face, iron_mask, third_eye
from injuries import patch, plated_mask
from pieces import FACE_WOUND, PIECES
from stand import Sculpted, Stand

SHAPES: dict[str, Callable[[Stand], Sculpted]] = {
    "head-young": face,
    "head-young-scarred": partial(face, scarred=True),
    "head-old": partial(face, old=True),
    "head-old-scarred": partial(face, old=True, scarred=True),
    "third-eye": third_eye,
    "mask-iron": iron_mask,
    "hair-matted": clear_headwear.matted,
    "hair-cropped": clear_headwear.cropped,
    "hair-braids": clear_headwear.braids,
    "hat-kettle": clear_headwear.kettle,
    "hat-candles": clear_headwear.candles,
    "hat-coif": clear_headwear.coif,
    "hat-hood": clear_headwear.hood,
    "tunic": clear_clothes.tunic,
    "dress": clear_clothes.dress,
    "skirt": clear_clothes.skirt,
    "trousers": clear_clothes.trousers,
    "jerkin": clear_clothes.jerkin,
    "scarf": clear_clothes.scarf,
    "apron": clear_clothes.apron,
    "belt": clear_clothes.belt,
    "cloak": clear_clothes.cloak,
    "wraps-arms": clear_clothes.arm_wraps,
    "wraps-feet": clear_body.foot_wraps,
    "boots": clear_body.boots,
    "breastplate": clear_armour.breastplate,
    "shoulder-plate": clear_armour.shoulder_plate,
    "shoulder-spikes": partial(clear_armour.shoulder_plate, spiked=True),
    "patch-young": patch(face, wound=FACE_WOUND),
    "patch-old": patch(partial(face, old=True), wound=FACE_WOUND),
    "patch-mask": partial(plated_mask, mask=iron_mask),
}
CLEARER = {name: (SHAPES.get(name, shapes), paint) for name, (shapes, paint) in PIECES.items()}
"""Each piece's shapes and the paint that takes its dye, as `PIECES` has them."""
