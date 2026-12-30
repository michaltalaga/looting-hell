"""Which shapes stand for each of the wardrobe's pieces."""
from collections.abc import Callable
from functools import partial

import armour
import bare
import beasts
import bones
import bows
import clothes
import hair
import heads
import headwear
import injuries
import kitchen
import office
import weaponry
from paints import BEARD, CLOAK, CLOTH, FUR, HAIR, HIDE, HOOD, LEGWEAR, RAGS, SCARF, WRAPS
from tools import Part, Tool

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
    "boots": (bare.boots, None),
    "breastplate": (armour.breastplate, None),
    "shoulder-plate": (armour.shoulder_plate, None),
    "shoulder-spikes": (partial(armour.shoulder_plate, spiked=True), None),
    "cloak": (clothes.cloak, CLOAK),
    "quiver": (clothes.quiver, None),
    "wraps-arms": (clothes.arm_wraps, WRAPS),
    "wraps-feet": (bare.foot_wraps, RAGS),
    "head-pig": (beasts.pig, None),
    "head-pig-scarred": (partial(beasts.pig, scarred=True), None),
    "head-goat": (beasts.goat, FUR),
    "head-goat-scarred": (partial(beasts.goat, scarred=True), FUR),
    "horns": (beasts.horns, None),
    "third-eye": (heads.third_eye, None),
    "head-skull": (bones.skull, None),
    "head-skull-nailed": (bones.nailed_skull, None),
    "rags": (bones.rags, CLOTH),
    "nailed-heart": (bones.nailed_heart, None),
    "collar-chain": (bones.collar, None),
    "iron-rings": (bones.iron_rings, None),
    "head-young": (heads.face, None),
    "head-young-scarred": (partial(heads.face, scarred=True), None),
    "head-old": (partial(heads.face, old=True), None),
    "head-old-scarred": (partial(heads.face, old=True, scarred=True), None),
    "beard": (hair.beard, BEARD),
    "hair-braids": (hair.braids, HAIR),
    "hair-topknot": (hair.topknot, HAIR),
    "hair-cropped": (hair.cropped, HAIR),
    "hair-matted": (hair.matted, HAIR),
    "hat-kettle": (headwear.kettle, None),
    "hat-candles": (headwear.candles, None),
    "hat-coif": (headwear.coif, HOOD),
    "mask-iron": (headwear.iron_mask, None),
    "hat-hood": (headwear.hood, HOOD),
    "wet-cloth": (headwear.wet_cloth, None),
    "patch-young": (injuries.patch(heads.face, wound=FACE_WOUND), None),
    "patch-old": (injuries.patch(partial(heads.face, old=True), wound=FACE_WOUND), None),
    # Over a black socket, or on black fur, a black patch wouldn't show.
    "patch-pig": (injuries.patch(beasts.pig, HIDE, ((0.060, 0.260, 0.060), (0.100, 0.130, 0.120), (0.085, 0.010, 0.130))), None),
    "patch-goat": (injuries.patch(beasts.goat, HIDE, ((0.060, 0.235, 0.070), (0.085, 0.130, 0.090), (0.050, 0.020, 0.165))), None),
    "patch-skull": (injuries.patch(bones.skull, HIDE), None),
    "patch-mask": (injuries.plated_mask, None),
    "peg-leg": (injuries.peg_leg, None),
    "bound-hand": (injuries.bound_hand, None),
}
"""Each piece's shapes, and the paint that takes the colour it is dyed in, if any does."""

SHOES = frozenset({"boots", "wraps-feet"})
"""What stands for the feet too: whoever wears none of these goes on bare ones."""

HELD_THINGS: dict[str, Callable[[], list[Part] | Tool]] = {
    "cleaver": kitchen.cleaver,
    "knife": kitchen.knife,
    "mallet": kitchen.mallet,
    "ladle": kitchen.ladle,
    "frying-pan": kitchen.frying_pan,
    "handbell": kitchen.handbell,
    "notched-sword": weaponry.notched_sword,
    "two-handed-sword": weaponry.two_handed_sword,
    "halberd": weaponry.halberd,
    "arquebus": weaponry.arquebus,
    "hammer": weaponry.hammer,
    "spade": weaponry.spade,
    "stamp": office.stamp,
    "bow": bows.bow,
    "arrow": bows.arrow,
    "crossbow": bows.crossbow,
    "bolt": bows.bolt,
}
"""What is held, by its name."""
