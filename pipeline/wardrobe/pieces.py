"""Every piece of the wardrobe by its name, and how each is made for a build."""
from collections.abc import Callable

import numpy as np

import armour
import beasts
import body
import garments
import hair
import headwear
import human
import joint
import kitchen
import skins
from build import Build
from cloth import Wearer
from figure import Piece
from forms import Clay
from model import Made
from paint import rise
from regions import HairParts, Regions


def bare_body(build: Build) -> Made:
    wrist, tip = build.at("hand_l"), build.tip("middle_03_l")
    ankle = build.at("foot_l")

    def attention(points: np.ndarray) -> np.ndarray:
        left = points * np.where(points[:, :1] < 0, (-1, 1, 1), 1)
        along = (left - wrist) @ (tip - wrist) / ((tip - wrist) @ (tip - wrist))
        hand = rise(along, -0.15, 0.0) * (np.linalg.norm(left - wrist, axis=-1) < 0.30)
        fingers = rise(along, 0.35, 0.5) * hand
        foot = rise(points[:, 2], ankle[2] + 0.02, 0.0)
        return 1 + 0.25 * hand + 0.35 * fingers + 0.1 * foot

    return Made([joint.body_piece(build, human.skull(human.MAN if build.man else human.WOMAN), "skin", 0.0035, 2800)], {body.SKIN: skins.body_skin(build)}, side=1024, attention=joint.minded(build, attention), parts=Regions(build))


def human_head(turned: Callable[[human.Face], human.Face] = lambda face: face) -> Callable[[Build], Made]:
    def made(build: Build) -> Made:
        forms, paints = human.head(build, turned(human.MAN if build.man else human.WOMAN))
        place = build.head

        def attention(points: np.ndarray) -> np.ndarray:
            own = place.own(points)
            features = rise(np.linalg.norm((own - (0, -0.10, -0.022)) / (0.060, 0.05, 0.078), axis=-1), 1.15, 0.85)
            return 1 + 0.4 * rise(own[:, 1], 0.03, -0.04) + 1.5 * features

        eyes = [form for form in forms if form.paint == "eye"]
        flesh = [form for form in forms if form.paint != "eye"]
        return Made([joint.head_piece(build, flesh, "skin", 0.0022, 1700), Piece(Clay(eyes), "plain", 0.0016, 96, 1.4)], paints, side=768, attention=joint.minded(build, attention))

    return made


def head_hair(style: Callable[[], list], triangles: int) -> Callable[[Build], Made]:
    return lambda build: Made([Piece(Clay(hair.on_head(build, style())), "dyed", 0.0036, triangles)], hair.PAINTS, parts=HairParts(build))


def full_beard(build: Build) -> Made:
    return Made([Piece(Clay(hair.on_head(build, hair.beard())), "dyed", 0.0036, 460)], hair.PAINTS)


def worn(garment: Callable[[Wearer], Made]) -> Callable[[Build], Made]:
    return lambda build: garment(Wearer(build))


PIECES: dict[str, Callable[[Build], Made]] = {
    "body": bare_body,
    "head-young": human_head(),
    "head-old": human_head(human.aged),
    "head-scarred": human_head(human.scarred),
    "head-goat": beasts.goat,
    "head-pig": beasts.pig,
    "head-skull": beasts.bare_skull,
    "third-eye": beasts.third_eye,
    "horns": beasts.horns,
    "hair-matted": head_hair(hair.matted, 950),
    "hair-braids": head_hair(hair.braided, 900),
    "hair-cropped": head_hair(hair.cropped, 700),
    "hair-topknot": head_hair(hair.topknot, 520),
    "beard": full_beard,
    "hat-kettle": headwear.kettle_hat,
    "hat-coif": headwear.coif,
    "hat-candles": headwear.candle_crown,
    "hat-hood": worn(headwear.hood),
    "mask-iron": headwear.iron_mask,
    "dress": worn(garments.dress),
    "tunic": worn(garments.tunic),
    "skirt": worn(garments.skirt),
    "trousers": worn(garments.trousers),
    "jerkin": worn(garments.jerkin),
    "breastplate": worn(armour.breastplate),
    "scarf": worn(garments.scarf),
    "cloak": worn(garments.cloak),
    "boots": worn(garments.boots),
    "apron": worn(garments.apron),
    "belt": worn(garments.belt),
    "wraps-arms": worn(garments.arm_wraps),
    "wraps-feet": worn(garments.foot_wraps),
    "shoulder-plate": worn(armour.shoulder_plate),
}


HELD: dict[str, Callable[[], Made]] = {
    "frying-pan": kitchen.frying_pan,
    "ladle": kitchen.ladle,
}
"""What is carried: the same for every build."""
