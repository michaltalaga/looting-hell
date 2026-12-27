"""Which shapes stand for each of the wardrobe's pieces."""
from functools import partial

import armour
import bones
import clothes
import heads
import headwear
import injuries
from paints import BEARD, CLOAK, CLOTH, FUR, HAIR, HIDE, HOOD, LEGWEAR, RAGS, SCARF, WRAPS

FACE_WOUND = ((0.050, 0.225, 0.090), (0.074, 0.120, 0.110), (0.050, 0.005, 0.110))
"""Where the wound that took an eye runs down a person's face."""

PIECES = {
    "tunic": (clothes.tunic, CLOTH),
    "dress": (clothes.dress, CLOTH),
    "trousers": (clothes.trousers, LEGWEAR),
    "skirt": (clothes.skirt, LEGWEAR),
    "jerkin": (clothes.jerkin, None),
    "scarf": (clothes.scarf, SCARF),
    "apron": (clothes.apron, None),
    "belt": (clothes.belt, None),
    "boots": (clothes.boots, None),
    "breastplate": (armour.breastplate, None),
    "shoulder-plate": (armour.shoulder_plate, None),
    "shoulder-spikes": (armour.shoulder_plate, None),
    "cloak": (clothes.cloak, CLOAK),
    "quiver": (clothes.quiver, None),
    "wraps-arms": (clothes.arm_wraps, WRAPS),
    "wraps-feet": (clothes.foot_wraps, RAGS),
    "head-pig": (heads.pig, None),
    "head-pig-scarred": (partial(heads.pig, scarred=True), None),
    "head-goat": (heads.goat, FUR),
    "head-goat-scarred": (partial(heads.goat, scarred=True), FUR),
    "horns": (heads.horns, None),
    "third-eye": (heads.third_eye, None),
    "head-skull": (heads.skull, None),
    "head-skull-nailed": (bones.nailed_skull, None),
    "rags": (bones.rags, CLOTH),
    "nailed-heart": (bones.nailed_heart, None),
    "collar-chain": (bones.collar, None),
    "head-young": (heads.human, None),
    "head-young-scarred": (partial(heads.human, scarred=True), None),
    "head-old": (partial(heads.human, old=True), None),
    "head-old-scarred": (partial(heads.human, old=True, scarred=True), None),
    "beard": (headwear.beard, BEARD),
    "hair-braids": (headwear.braids, HAIR),
    "hair-topknot": (headwear.topknot, HAIR),
    "hair-cropped": (headwear.cropped, HAIR),
    "hair-matted": (headwear.matted, HAIR),
    "hat-kettle": (headwear.spiked_kettle, None),
    "hat-candles": (headwear.candles, None),
    "hat-coif": (headwear.coif, HOOD),
    "mask-iron": (headwear.iron_mask, None),
    "hat-hood": (headwear.hood, HOOD),
    "patch-young": (injuries.patch(heads.human, wound=FACE_WOUND), None),
    "patch-old": (injuries.patch(partial(heads.human, old=True), wound=FACE_WOUND), None),
    # Over a black socket, or on black fur, a black patch wouldn't show.
    "patch-pig": (injuries.patch(heads.pig, HIDE, ((0.060, 0.260, 0.060), (0.100, 0.130, 0.120), (0.085, 0.010, 0.130))), None),
    "patch-goat": (injuries.patch(heads.goat, HIDE, ((0.060, 0.235, 0.070), (0.085, 0.130, 0.090), (0.050, 0.020, 0.165))), None),
    "patch-skull": (injuries.patch(heads.skull, HIDE), None),
    "patch-mask": (injuries.plated_mask, None),
    "peg-leg": (injuries.peg_leg, None),
    "bound-hand": (injuries.bound_hand, None),
}
"""Each piece's shapes, and the paint that takes the colour it is dyed in, if any does."""

SHOES = frozenset({"boots", "wraps-feet"})
"""What stands for the feet too: whoever wears none of these goes on bare ones."""
