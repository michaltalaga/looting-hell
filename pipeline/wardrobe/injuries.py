"""What a lasting injury leaves to be seen on whoever has it, laid over all they wear: a patch over a lost eye, a peg for a
smashed leg, rags bound round a mangled hand. Each is on the left."""
from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np

import beasts
import grim
import human
from beasts import GOAT_EYE, GOAT_SCAR, PIG_EYE, SOCKET
from body import hand_axes
from build import Build, HeadPlace
from cloth import Wearer
from figure import Piece
from forms import Clay, Form, ball, facing, hoop, limb, shaped, trimmed, unit
from garments import creased, strips, wound
from headwear import MASK, MASK_CHIN, egg
from model import Made, Stump
from noise import cloudy
from paint import Coat, Paint, Spots, from_lines, mix, rgb, rise
from rags import dyed
from scar import Scar, through

PLAIN = "plain"
"""The mesh of what is never dyed."""
FILTHY = rgb("#c4ad86")
"""What clean linen's colour is multiplied by, once it has been round a wound for weeks."""


@dataclass(frozen=True)
class LostEye:
    """Where a head's left eye was, in its own measure, and how the patch over it is tied on."""

    at: np.ndarray
    out: tuple[float, float, float]
    """The way it looked."""
    strap: tuple[tuple[float, float], ...]
    """How high the strap lies at some turns round the head, in degrees: 0 is ahead, 90 its left ear."""
    size: tuple[float, float] = (0.0250, 0.0215)
    """Half the patch's width and height."""
    scar: Scar | None = None
    """The wound that took it, which runs out from under the patch."""
    under_ears: float = np.inf
    """How far out from the head's middle the strap goes at most, so that it runs under ears that hang."""


HUMAN_STRAP = ((-150, 0.052), (-100, 0.060), (-60, 0.068), (-22, 0.063), (0, 0.044), (20, 0.018), (40, 0.012), (62, 0.030), (90, 0.050), (130, 0.050))
"""From the patch up over the other brow, and to its other side over the ear."""
FACE = LostEye(np.array((0.0325, -0.0800, 0.0095)), (0.30, -1, 0), HUMAN_STRAP, scar=through(human.EYE))
SKULL = LostEye(SOCKET + (0, 0.006, 0.002), (0.30, -1, 0), HUMAN_STRAP, (0.0265, 0.0245))
PIG = LostEye(PIG_EYE + (0.004, -0.010, 0), (0.55, -1, 0.10), ((-150, 0.030), (-90, 0.030), (-50, 0.056), (-20, 0.066), (0, 0.062), (20, 0.036), (45, 0.022), (90, 0.024), (130, 0.028)), (0.0250, 0.0220), through(PIG_EYE))
GOAT = LostEye(GOAT_EYE + (0.010, 0, 0), (1, -0.45, 0.05), ((-150, 0.006), (-90, 0.004), (-55, 0.030), (-30, 0.060), (0, 0.068), (25, 0.050), (45, 0.034), (70, 0.012), (100, 0.004), (140, 0.006)), (0.0250, 0.0220), GOAT_SCAR, 0.088)

STRAP_HALF, STRAP_OFF = 0.0052, 0.0034
"""Half the strap's width, and how far it lies off the skin."""
PATCH_OFF, PATCH_DEEP = 0.0040, 0.0090
RAISED = 0.0020
"""How far the wound's own skin is laid over the head's, so that it is what shows, an older scar there or not."""
WOUND_HALF = 0.0092
INFLAMED = rgb("#a5463c")


def patch(head: Callable[[Build], Made], eye: LostEye) -> Callable[[Build], Made]:
    """A leather patch tied over the hole where an eye was, the wound running out from under it. It is grown off the head's own clay, so hair and hats lie over its strap."""

    def made(build: Build) -> Made:
        whole = head(build)
        clay, place = Clay([form for piece in whole.pieces for form in piece.uncut.forms]), build.head
        axes = facing(eye.out)

        def off_eye(own: np.ndarray) -> np.ndarray:
            """How far out from the patch's middle each place is, 1 at its edge, which is drawn to a blunt point below."""
            at = (own - eye.at) @ axes
            across, up = at[:, 0] / eye.size[0], at[:, 2] / eye.size[1]
            return np.where(up < 0, np.hypot(across, up * (0.92 - 0.10 * np.abs(across))), (np.abs(across) ** 2.6 + np.abs(up) ** 2.6) ** (1 / 2.6))

        def leather(points: np.ndarray) -> np.ndarray:
            own = place.own(points)
            out = off_eye(own)
            skin = clay.distance(points, 0.04)
            dome = (np.linalg.norm(((own - eye.at) @ axes) / (eye.size[0] * 1.02, PATCH_DEEP, eye.size[1] * 1.02), axis=-1) - 1) * PATCH_DEEP
            pad = np.minimum(skin - PATCH_OFF - 0.0012 * rise(out, 0.80, 0.92), dome)
            behind = -((own - eye.at) @ axes)[:, 1] - 0.030
            return np.maximum.reduce([pad, (out - 1) * 0.018, behind * place.size])

        def tied(points: np.ndarray) -> np.ndarray:
            own = place.own(points)
            turn = np.degrees(np.arctan2(own[:, 0], -(own[:, 1] - 0.012)))
            turns, highs = np.array(eye.strap).T
            high = np.interp(turn, turns, highs, period=360)
            slope = np.interp(turn + 6, turns, highs, period=360) - np.interp(turn - 6, turns, highs, period=360)
            along = np.radians(12) * np.maximum(np.hypot(own[:, 0], own[:, 1] - 0.012), 0.05)
            across = np.abs(own[:, 2] - high) * np.cos(np.arctan(slope / along)) * place.size
            ears = (np.abs(own[:, 0]) - eye.under_ears) * place.size
            return np.maximum.reduce([clay.distance(points, 0.04) - STRAP_OFF, across - STRAP_HALF, ears])

        around = place.there((-0.18, -0.26, -0.10)), place.there((0.18, 0.17, 0.15))
        pad = Form(leather, *around, ("head",), "patch")
        strap = Form(tied, *around, ("head",), "strap")

        def under(points: np.ndarray) -> np.ndarray:
            return clay.distance(points, 0.04) < 0.0008

        pieces = [Piece(Clay([strap, pad]), PLAIN, 0.0021, 330, unseen=under)]
        paints = {**grim.PAINTS, "patch": grim.bloodied(grim.strap, tuple(place.there(eye.at - (0, 0, 0.020))), (0.020, 0.030, 0.012))}
        if eye.scar:
            skin_of = whole.pieces[0]
            pieces.append(Piece(Clay([wounded(clay, place, eye, off_eye)]), skin_of.mesh, 0.0021, 170, 1.8, unseen=under))
            paints["wound"] = raw(whole.paints[skin_of.uncut.forms[-1].paint], eye.scar, place)
        return Made(pieces, paints, side=256)

    return made


def from_wound(own: np.ndarray, scar: Scar) -> np.ndarray:
    """How far each place of a head is from the middle of the wound, on the side it was struck from."""
    return from_lines(own, [scar.line], tuple(np.where(np.array(scar.seen) != 0, 0.35, 1.0))) / scar.wide


def raw(under: Paint, scar: Scar, place: HeadPlace) -> Paint:
    """The head's own skin with a gash in it that never closed well: swollen, and dark with blood along its middle."""

    def paint(spots: Spots) -> Coat:
        coat, away = under(spots), from_wound(place.own(spots.at), scar) + 0.0030 * (cloudy(spots.at, 0.012, 87) - 0.5)
        swollen, open_ = rise(away, 0.0085, 0.0045), rise(away, 0.0040, 0.0022)
        colour = mix(mix(coat.colour, INFLAMED, 0.85 * swollen), grim.BLOOD, open_)
        return Coat(colour, 0.55 - 0.20 * open_, 0, 0.0010 * swollen - 0.0016 * open_)

    return paint


def wounded(clay: Clay, place: HeadPlace, eye: LostEye, off_eye: Callable[[np.ndarray], np.ndarray]) -> Form:
    """The skin along the wound, but for what the patch covers."""
    seen = np.array(eye.scar.seen, np.float32)

    def distance(points: np.ndarray) -> np.ndarray:
        own = place.own(points)
        away = from_wound(own, eye.scar) - WOUND_HALF
        return np.maximum.reduce([clay.distance(points, 0.04) - RAISED, away * place.size, (0.86 - off_eye(own)) * 0.02, -(own @ seen) * place.size])

    return Form(distance, place.there((-0.02, -0.20, -0.09)), place.there((0.10, 0.03, 0.12)), ("head",), "wound")


BLACKENED = (0.34, 0.31, 0.30)
"""What iron's colour is multiplied by, black from the fire it was cut out by."""
BLOOD_RUNS = [[(0.024, 0, 0.0), (0.023, 0, -0.045)], [(0.037, 0, 0.0), (0.038, 0, -0.070)], [(0.050, 0, 0.0), (0.050, 0, -0.030)]]


def plated_mask(build: Build) -> Made:
    """A black plate nailed over the slit that an iron mask's wearer saw through, blood run down from under it."""
    place, turn = build.head, facing((0.30, -1, 0.02), (0.10, 0, 1))
    middle = np.array((0.0350, -0.1080, 0.0120))

    def sheet(points: np.ndarray) -> np.ndarray:
        own = place.own(points)
        at = (own - middle) @ turn
        shell = np.minimum(egg(own, *MASK), egg(own, *MASK_CHIN)) - 0.0085 - 0.0025 * cloudy(own, 0.02, 9)
        corners = np.maximum(np.abs(at[:, 0] + 0.10 * at[:, 2]) - 0.0265, np.abs(at[:, 2] + 0.06 * at[:, 0]) - 0.0165)
        return np.maximum.reduce([shell, corners, -at[:, 1] - 0.03]) * place.size

    def run_down(points: np.ndarray) -> np.ndarray:
        own = place.own(points)
        shell = np.minimum(egg(own, *MASK), egg(own, *MASK_CHIN)) - 0.0065
        run = from_lines(own, BLOOD_RUNS, (1, 0, 1)) - 0.0042 - 0.0016 * np.sin(own[:, 2] * 260)
        return np.maximum.reduce([shell, run, own[:, 1] + 0.050]) * place.size

    around = place.there((-0.02, -0.17, -0.09)), place.there((0.09, -0.04, 0.05))
    plate, blood = Form(sheet, *around, ("head",), "plate"), Form(run_down, *around, ("head",), "gore")
    nails = []
    for side in (-1, 1):
        for up in (-1, 1):
            root = middle + turn @ np.array((0.0205 * side, 0, 0.0105 * up))
            ray = turn[:, 1]
            reach = np.linspace(-0.04, 0.05, 181)
            along = root + reach[:, None] * ray
            depth = np.minimum(egg(along, *MASK), egg(along, *MASK_CHIN))
            nails.append(ball(root + reach[np.argmin(np.abs(depth - 0.0100))] * ray, (0.0046, 0.0046, 0.0046), "head", "brass"))
    clay = Clay([blood, plate, *place.put(nails)])
    paints = {**grim.PAINTS, "plate": dyed(grim.iron, BLACKENED), "gore": gore}
    return Made([Piece(clay, PLAIN, 0.0021, 280, unseen=lambda points: np.minimum(egg(own := place.own(points), *MASK), egg(own, *MASK_CHIN)) < 0.003)], paints, side=256)


def gore(spots: Spots) -> Coat:
    """Blood dried where it ran."""
    return Coat(mix(grim.BLOOD_OLD, grim.BLOOD, cloudy(spots.at, 0.010, 86)), 0.45)


CUT_OFF = 0.050
"""How far under the knee a smashed leg was taken off, in metres."""
CUP = 0.165
"""How far under the knee the cup that holds the stump ends."""


def peg_leg(build: Build) -> Made:
    """A turned wooden peg on a leather cup bound with iron, filthy rags stuffed round the stump."""
    wearer = Wearer(build)
    knee, ankle = build.at("calf_l"), build.at("foot_l")
    down, thick = unit(ankle - knee), build.shape.limbs
    tip = np.array((*(knee + down * (knee[2] / -down[2]))[:2], 0.0)) * (1, 1, 1) + (0, -0.012, 0)

    def at(share: float) -> np.ndarray:
        """A place on the peg, from under the knee (0) to its tip (1)."""
        return knee + share * (tip - knee)

    long = float(np.linalg.norm(tip - knee))
    bone = ("calf_l",)
    wide = 0.0445 * thick + 0.026
    cup = limb([at(0.032 / long), at(0.075 / long), at(0.120 / long), at(CUP / long)], [(wide * 0.98, wide * 1.04), (wide, wide * 1.05), (wide * 0.86, wide * 0.90), (0.036, 0.036)], bone, "hide", rounds=6)
    peg = limb([at((CUP - 0.02) / long), at(0.52), at(0.62), at(0.92)], [0.0275, 0.0235, 0.0245, 0.0190], bone, "timber", grain=-down, rounds=6)
    turned = shaped(peg, lambda points: 0.0028 * np.sin(np.clip((points - at(0.52)) @ down, -0.03, 0.03) * 2 * np.pi / 0.020) * rise(np.abs((points - at(0.52)) @ down), 0.031, 0.026), 0.003)
    shoe = trimmed(limb([at(0.90), at(1.0)], [0.0232, 0.0250], bone, "iron"), (0, 0, 0.001), (0, 0, -1))
    collar = hoop(at((CUP - 0.004) / long), down, (0.0385, 0.0385), 0.0100, 0.0200, bone, "iron", up=(0, 1, 0))
    band = hoop(at(0.085 / long), down, (wide * 1.02, wide * 1.07), 0.0090, 0.0170, bone, "strap", up=(0, 1, 0))
    buckle = ball(at(0.085 / long) + (wide * 0.55, -wide * 0.92, 0), (0.0100, 0.0060, 0.0105), bone, "brass", facing((0.5, -1, 0)))

    def stuffed(points: np.ndarray) -> np.ndarray:
        return 0.0100 * creased(points, 0.030, 61) + 0.0035 * np.sin(points[:, 2] * 2 * np.pi / 0.013 + 9 * points[:, 0])

    high = knee[2] - 0.018
    rags = wearer.over(0.0170, "cloth", (0.0, -0.26, knee[2] - 0.062), (0.30, 0.22, high + 0.012), stuffed, lambda points: points[:, 2] - high + 0.022 * cloudy(points, 0.030, 62) + 0.10 * (points[:, 1] - knee[1])).but(bones=bone, follow=None)
    paints = {**grim.PAINTS, "cloth": grim.bloodied(dyed(grim.cloth(1.3, seed=17), FILTHY), tuple(at(0.02) + (0.02, -0.05, 0)), (0.07, 0.07, 0.035)), "timber": grim.timber}

    def under(points: np.ndarray) -> np.ndarray:
        return (wearer.skin.distance(points) < 0.004) & ((points - knee) @ down < CUT_OFF)

    solid = Clay([turned, shoe, collar, cup, band, buckle])
    return Made([Piece(solid, PLAIN, 0.0036, 430, unseen=under), Piece(Clay([rags]), PLAIN, 0.0042, 150, unseen=under)], paints, side=512, stump=Stump("calf_l", CUT_OFF))


FIST = ((0.066, 0.004, 0.0), (0.056, 0.054, 0.050))
"""The middle of the lump that a closed hand is bound into, ahead of the wrist, across it and out of its back, and its radii that way."""


def bound_hand(build: Build) -> Made:
    """What is left of a hand, bound into a lump of filthy rags with whatever it holds."""
    wearer, axes = Wearer(build), hand_axes(build)
    turn = np.stack([axes.ahead, axes.across, axes.back], -1).astype(np.float32)
    wrist, elbow = build.at("hand_l"), build.at("lowerarm_l")
    size = build.shape.limbs**0.7
    middle, radii = (size * np.array(each) for each in FIST)
    way = unit(wrist - elbow)
    lump = ball(wrist + turn @ middle, radii, ("hand_l",), "cloth", turn)

    def folds(points: np.ndarray) -> np.ndarray:
        across, which = wound(points, wrist, axes.ahead, 0.026)
        return 0.0048 * rise(across, 1.0, 0.15) + 0.0016 * np.sin(which * 7.1) + 0.0060 * creased(points, 0.032, 71)

    cuff = limb([wrist - 0.075 * way, wrist - 0.030 * way, wrist + 0.030 * axes.ahead], [(0.0340 * size, 0.0320 * size), (0.0360 * size, 0.0330 * size), (0.0450 * size, 0.0400 * size)], ("lowerarm_l", "hand_l"), "cloth", wide=axes.across, melt=0.016)
    tail = limb([wrist + turn @ (0.020, -0.028, 0.0), wrist + turn @ (0.024, -0.046, -0.030), wrist + turn @ (0.020, -0.050, -0.085)], [(0.0120, 0.0060), (0.0130, 0.0040), (0.0040, 0.0025)], ("hand_l",), "cloth", wide=axes.ahead)
    cord = hoop(wrist + 0.012 * axes.ahead, axes.ahead, (0.0460 * size, 0.0410 * size), 0.0100, 0.0140, ("hand_l",), "strap", up=tuple(axes.back))
    bundle = [shaped(lump, folds, 0.014), shaped(cuff, folds, 0.014)]
    soaked = grim.bloodied(strips(wrist, axes.ahead, 0.026, dyed(grim.cloth(1.2, seed=27), FILTHY)), tuple(wrist + turn @ (middle + (0.030, 0, 0.015))), (0.075, 0.075, 0.075))
    return Made([Piece(Clay([*bundle, tail, cord]), PLAIN, 0.0036, 420, unseen=lambda points: wearer.skin.distance(points) < 0)], {**grim.PAINTS, "cloth": soaked}, side=512)
