"""Every piece of the wardrobe by its name, and how each is made for a build."""
from collections.abc import Callable
from pathlib import Path

import numpy as np

import armour
import beasts
import blades
import body
import bows
import dead
import digging
import garments
import hair
import headwear
import human
import injuries
import joint
import kitchen
import quiver
import skins
import smithy
import stamps
import tools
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
        return 1 + 0.25 * hand + 0.28 * fingers + 0.35 * foot

    return Made([joint.body_piece(build, human.skull(human.MAN if build.man else human.WOMAN), "skin", 0.0035, 2900)], {body.SKIN: skins.body_skin(build)}, side=1024, attention=joint.minded(build, attention), parts=Regions(build))


def human_head(turned: Callable[[human.Face], human.Face] = lambda face: face) -> Callable[[Build], Made]:
    def made(build: Build) -> Made:
        forms, paints = human.head(build, turned(human.MAN if build.man else human.WOMAN))
        place = build.head

        def attention(points: np.ndarray) -> np.ndarray:
            own = place.own(points)
            features = rise(np.linalg.norm((own - (0, -0.10, -0.022)) / (0.060, 0.05, 0.078), axis=-1), 1.15, 0.85)
            ears = rise(np.linalg.norm((own * np.where(own[:, :1] < 0, (-1, 1, 1), 1) - (0.082, 0.014, -0.005)) / (0.022, 0.030, 0.042), axis=-1), 1.15, 0.90)
            return 1 + 0.4 * rise(own[:, 1], 0.03, -0.04) + 1.5 * features + 0.7 * ears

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


SCARRED: dict[str, Callable[[Build], Made]] = {
    "head-young": human_head(human.scarred),
    "head-old": human_head(lambda face: human.scarred(human.aged(face))),
    "head-goat": lambda build: beasts.goat(build, scar=True),
    "head-pig": lambda build: beasts.pig(build, scar=True),
}
"""The heads that can have a scar, each made once more with it: a scar is cut into the skin, so it can't be a piece laid over it."""

PATCHED: dict[str, Callable[[Build], Made]] = {
    "patch-young": injuries.patch(human_head(), injuries.FACE),
    "patch-old": injuries.patch(human_head(human.aged), injuries.FACE),
    "patch-goat": injuries.patch(beasts.goat, injuries.GOAT),
    "patch-pig": injuries.patch(beasts.pig, injuries.PIG),
    "patch-skull": injuries.patch(beasts.bare_skull, injuries.SKULL),
    "patch-mask": injuries.plated_mask,
}
"""What covers a lost eye, made for each head and for the mask that hides one."""

FOR_ALL: dict[str, Callable[[Build], Made]] = {
    "body": bare_body,
    "head-young": human_head(),
    "head-old": human_head(human.aged),
    "head-goat": beasts.goat,
    "head-pig": beasts.pig,
    **{f"{name}-scarred": made for name, made in SCARRED.items()},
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
    "wet-cloth": headwear.wet_cloth,
    "mask-iron": headwear.iron_mask,
    "dress": worn(garments.dress),
    "tunic": worn(garments.tunic),
    "skirt": worn(garments.skirt),
    "trousers": worn(garments.trousers),
    "jerkin": worn(garments.jerkin),
    "breastplate": worn(armour.breastplate),
    "scarf": worn(garments.scarf),
    "cloak": worn(garments.cloak),
    "quiver": worn(quiver.quiver),
    "boots": worn(garments.boots),
    "apron": worn(garments.apron),
    "belt": worn(garments.belt),
    "wraps-arms": worn(garments.arm_wraps),
    "wraps-feet": worn(garments.foot_wraps),
    "shoulder-plate": worn(armour.shoulder_plate),
    **PATCHED,
    "peg-leg": injuries.peg_leg,
    "bound-hand": injuries.bound_hand,
}


def pieces_for(build: Build) -> dict[str, Callable[[Build], Made]]:
    """How each piece is made for a build: a skeleton has some of its own."""
    return {**FOR_ALL, **dead.PIECES} if build.shape.fleshless else FOR_ALL


HELD: dict[str, Callable[[Path], Made]] = {
    "frying-pan": lambda plain: kitchen.frying_pan(),
    "ladle": lambda plain: kitchen.ladle(),
    "notched-sword": lambda plain: blades.notched_sword(),
    "spade": lambda plain: digging.spade(),
    "hammer": lambda plain: smithy.hammer(),
    "stamp": lambda plain: stamps.stamp(),
    "bow": lambda plain: bows.bow(),
    "arrow": lambda plain: bows.arrow(),
    "crossbow": lambda plain: bows.crossbow(),
    "bolt": lambda plain: bows.bolt(),
    **tools.REPAINTED,
}
"""What is carried, the same for every build, made with the folder of the game's plain parts at hand."""
