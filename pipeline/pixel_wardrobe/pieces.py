"""Which shapes stand for each of the wardrobe's pieces."""
from functools import partial

import armour
import bones
import clothes
import heads
import headwear
from paints import BEARD, CLOAK, CLOTH, FUR, HAIR, HOOD, LEGWEAR, RAGS, SCARF, WRAPS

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
}
"""Each piece's shapes, and the paint that takes the colour it is dyed in, if any does."""

SHOES = frozenset({"boots", "wraps-feet"})
"""What stands for the feet too: whoever wears none of these goes on bare ones."""
