"""A dead man dug up to fight on: the skeleton that is dressed like the woman and the man are, its skulls, and what only
the dead wear."""
from collections.abc import Callable
from dataclasses import dataclass, replace

import grim
import numpy as np
from bare_bones import feet, forearms, hands, pelvis, rib_cage, shins, shoulders, spine_line, stouter, thighs, upper_arms, vertebrae
from beasts import SOCKET, bare_skull
from build import Build
from cloth import Skirt
from figure import Piece
from forms import Clay, Form, ball, both, hoop, limb, placed, unit
from irons import chain, nail, shoulder_lames
from model import Made
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise
from rags import Slit, dyed, girdle, lit, rags
from regions import Regions

BONES, PLAIN, DYED = "skin", "plain", "dyed"
"""The meshes things go into: bones take a colour as skin does, rags a dye, and the rest stays as painted."""
BONE_COLOUR = rgb("#d6c69e")
"""The bones' colour as this file paints them; they are kept pale by as much, so that a figure's own bone colour can be laid over them."""
BROKEN = {(1, 2): 0.75, (-1, 4): 0.58, (-1, 5): 0.80}
"""His broken ribs: how much is left of each."""

BONE, BONE_WORN, GRAVE, ROT = rgb("#a18d68"), rgb("#cdbd95"), rgb("#4d3722"), rgb("#22160e")
SINEW, SINEW_DARK, GORE = rgb("#5c2116"), rgb("#260d09"), rgb("#6e130b")
OLD_IRON = (0.66, 0.58, 0.56)
"""What iron's colour is multiplied by, blackened by the ground it lay in."""
EMBER, EMBER_HOT = rgb("#ff5a14"), rgb("#ffc65a")
TEARS = [Slit(-0.85, 0.50, 1.02), Slit(0.60, 0.16, 0.74), Slit(2.05, 0.22, 0.86), Slit(-2.40, 0.18, 0.70)]
"""Where his rags are open: widest over the right leg."""
NAILS = 9
GAPE = 0.24
"""How far a nailed skull's jaw hangs open, in radians."""
IRON = dyed(grim.iron, OLD_IRON)
"""Iron that lay in the ground with him."""


def grave_bone(joints: list[np.ndarray]) -> Paint:
    """Bone that lay in wet earth: pale where it is worn, black in its cracks, sinew dried on it round the joints."""

    def paint(spots: Spots) -> Coat:
        at = spots.at
        stains, fine = cloudy(at, 0.060, 3), cloudy(at, 0.011, 6)
        colour = mix(BONE, BONE_WORN, 0.75 * rise(stains, 0.52, 0.78))
        colour = mix(colour, GRAVE, 0.85 * rise(stains, 0.50, 0.26))
        cracks = rise(np.abs(cloudy(at, 0.045, 31) - 0.5), 0.011, 0.002) * rise(cloudy(at, 0.09, 33), 0.42, 0.56)
        pores = rise(blotches(at, 0.0045, 12), 0.78, 0.92)
        colour = mix(colour, ROT, np.maximum(0.85 * cracks, 0.45 * pores))
        soiled = rise(at[:, 2] + 0.22 * (cloudy(at * (1, 1, 0.4), 0.05, 35) - 0.5), 0.42, 0.04)
        colour = mix(colour, grim.EARTH * 0.8, 0.80 * soiled)
        away = np.min([np.linalg.norm(at - joint, axis=-1) for joint in joints], 0)
        threads = strands(at, spots.grain, 0.0042, 0.050, 21)
        torn = 0.075 * (cloudy(at, 0.030, 22) - 0.5) + 0.045 * (threads - 0.5)
        sinew = rise(away + torn, 0.062, 0.050)
        colour = mix(colour, mix(SINEW_DARK, SINEW, threads), 0.92 * sinew)
        return Coat(colour * (0.80 + 0.32 * fine)[:, None], 0.70 - 0.22 * sinew, 0, 0.0012 * fine - 0.0018 * cracks - 0.0007 * pores + 0.0030 * sinew * threads)

    return paint


def tarnished(under: Paint, roots: np.ndarray) -> Paint:
    """A skull: smoked and soiled from the grave, blood run down from each of its nails, whose roots these are."""

    def paint(spots: Spots) -> Coat:
        coat, at = under(spots), spots.at
        dirty = rise(cloudy(at, 0.050, 61), 0.36, 0.62)
        colour = mix(coat.colour * 0.92, GRAVE, 0.60 * dirty)
        colour = mix(colour, ROT, 0.55 * rise(cloudy(at * (1, 1, 0.5), 0.035, 62), 0.56, 0.74))
        blood = np.zeros(len(at), np.float32)
        for number, root in enumerate(roots):
            off = at - root
            fallen = -off[:, 2]
            aside = np.linalg.norm(off - spots.out * (off * spots.out).sum(-1, keepdims=True), axis=-1)
            beside = np.sqrt(np.maximum(aside**2 - np.maximum(fallen, 0) ** 2, 0)) + 0.004 * (cloudy(at, 0.012, 63) - 0.5)
            long = 0.030 + 0.030 * (number * 0.618 % 1)
            blood = np.maximum(blood, np.maximum(rise(beside, 0.0070, 0.0035) * rise(fallen, long, long * 0.6) * (fallen > 0), rise(aside, 0.013, 0.007)))
        return replace(coat, colour=mix(colour, mix(grim.BLOOD_OLD, GORE, cloudy(at, 0.02, 64)), 0.92 * blood), rough=coat.rough - 0.25 * blood)

    return paint


def sinew(spots: Spots) -> Coat:
    threads = strands(spots.at, spots.grain, 0.0050, 0.050, 4)
    return Coat(mix(SINEW_DARK, SINEW, threads), 0.45, 0, 0.0030 * threads)


def ember(spots: Spots) -> Coat:
    hot = cloudy(spots.at, 0.009, 5)
    return Coat(mix(EMBER, EMBER_HOT, rise(hot, 0.45, 0.70)), 1.0, 0, 0, 1.0)


@dataclass(frozen=True)
class Hinge:
    """How the jaw hangs open: turned about its joints by this much, in radians."""

    pivot: np.ndarray
    angle: float

    @property
    def turn(self) -> np.ndarray:
        """Its columns are the jaw's own axes as it hangs."""
        cos, sin = np.cos(self.angle), np.sin(self.angle)
        return np.array([[1, 0, 0], [0, cos, -sin], [0, sin, cos]], np.float32)

    def opened(self, forms: list[Form], renamed: dict[str, str]) -> list[Form]:
        return [placed(form, self.pivot - self.turn @ self.pivot, 1, self.turn).but(paint=renamed.get(form.paint, form.paint)) for form in forms]

    def painted(self, paint: Paint) -> Paint:
        """A paint that knows its places by the closed jaw."""
        return lambda spots: paint(Spots((spots.at - self.pivot) @ self.turn + self.pivot, spots.out @ self.turn, spots.grain @ self.turn))


def crown(build: Build) -> tuple[list[Form], np.ndarray]:
    """Nails hammered in all round the brow, and where each goes in."""
    found, roots = [], []
    for number in range(NAILS):
        turn = (number / NAILS + 0.02 * np.sin(5 * number)) * 2 * np.pi
        way = np.array((np.sin(turn), -np.cos(turn), 0))
        high = 0.076 + 0.007 * np.sin(3.1 * number)
        root = np.array((0.0660 * way[0], 0.012 + 0.0870 * way[1], high))
        out = unit(way + (0, 0, 0.85 + 0.25 * np.sin(2.3 * number)))
        roots.append(build.head.there(root))
        found += nail(roots[-1], out, 0.050 + 0.012 * np.sin(1.7 * number), "head")
    return found, np.array(roots)


def pale(paint: Paint) -> Paint:
    """A paint of bone without the bones' own colour, which each figure lays over it."""
    return dyed(paint, 1 / BONE_COLOUR)


def bones(build: Build) -> Made:
    """All of him but the skull."""
    sinewed = [build.at(joint) * side for joint in ("upperarm_l", "lowerarm_l", "hand_l", "thigh_l", "calf_l", "foot_l") for side in ((1, 1, 1), (-1, 1, 1))]

    def of(forms: list[Form], step: float, triangles: int) -> Piece:
        """Bones that each move whole."""
        return Piece(Clay(stouter(forms)), BONES, step, triangles, stiff=True)

    pieces = [
        of([*vertebrae(build), *rib_cage(BROKEN)], 0.0030, 1640),
        of(shoulders(build), 0.0032, 320),
        of(pelvis(build), 0.0036, 340),
        of(upper_arms(build), 0.0034, 190),
        of(forearms(build), 0.0034, 280),
        of(hands(build), 0.0022, 1200),
        of(thighs(build), 0.0036, 240),
        of(shins(build), 0.0036, 280),
        of(feet(build), 0.0032, 330),
    ]
    return Made(pieces, {"bones": pale(grave_bone(sinewed))}, side=1024, parts=Regions(build))


def skull(build: Build) -> Made:
    """A bare skull, its jaw shut."""
    made = bare_skull(build)
    # Its neck is the spine's own bones.
    _, cranium, jaw = made.pieces
    paints = {**made.paints, "bone": pale(tarnished(made.paints["bone"], np.empty((0, 3)))), "teeth": pale(made.paints["teeth"])}
    return replace(made, pieces=[replace(cranium, mesh=BONES, triangles=1000), replace(jaw, mesh=BONES, triangles=360)], paints=paints)


def nailed_skull(build: Build) -> Made:
    """Nails hammered in round the brow, embers for eyes, the jaw hanging open."""
    made = bare_skull(build)
    _, cranium, jaw = made.pieces
    nails, roots = crown(build)
    hinge = Hinge(build.head.there((0, 0.004, -0.018)), GAPE)
    glow = SOCKET + (0, 0.016, 0)
    eyes = both(ball(build.head.there(glow), 0.0105, "head", "ember"))
    pieces = [
        replace(cranium, mesh=BONES, triangles=1000),
        replace(jaw, mesh=BONES, triangles=360, clay=Clay(hinge.opened(jaw.clay.forms, {"teeth": "lower teeth"}))),
        Piece(Clay(eyes), PLAIN, 0.0024, 60),
        Piece(Clay(nails), PLAIN, 0.0022, 230, stiff=True),
    ]
    paints = {
        **made.paints, "iron": IRON, "ember": ember, "teeth": pale(made.paints["teeth"]), "lower teeth": hinge.painted(pale(made.paints["teeth"])),
        "bone": lit(pale(tarnished(made.paints["bone"], roots)), build.head.there(glow), 0.012, 0.031, EMBER, 0.55),
    }
    return replace(made, pieces=pieces, paints=paints)


def loin_rags(build: Build) -> Made:
    """What is left of a dead man's clothes, tied round his hips with a rope."""
    bell = Skirt(build, 1.045, 0.36, 0.055, folds=13, deep=0.020, torn=0.40, seed=8)
    rope = limb(girdle(bell, bell.top - 0.022), [0.0085] * 17, ("pelvis",), "rope")
    paints = {**grim.PAINTS, "cloth": grim.bloodied(grim.cloth(2.0, mud_from=0.95, mud_to=0.45, seed=5), (0.03, -0.14, 0.78), (0.12, 0.10, 0.20))}
    return Made([Piece(Clay([rags(bell, TEARS)]), DYED, 0.0062, 800), Piece(Clay([rope]), PLAIN, 0.0034, 110, stiff=True)], paints, side=768)


def collar_and_chain(build: Build) -> Made:
    """An iron collar, the end of a torn chain hanging from it down the chest."""
    neck = spine_line(build)[-4]
    collar = hoop(neck + (0, -0.004, 0), unit(build.at("head") - build.at("neck_01")), (0.054, 0.056), 0.0085, 0.030, "neck_01", "iron")
    front = np.array((0.010, -0.128, 1.375))
    hung = chain([neck + (0.006, -0.062, -0.012), front, front + (0.012, -0.012, -0.090), front + (0.004, -0.004, -0.180)], 0.040, PLAIN, ("spine_03",))
    return Made([Piece(Clay([collar]), PLAIN, 0.0034, 90, stiff=True), hung], {**grim.PAINTS, "iron": IRON}, side=256)


def nailed_heart(build: Build) -> Made:
    """His heart, dried black, a nail through it to hold it between the ribs."""
    heart = [ball((0.018, -0.012, 1.300), (0.036, 0.030, 0.046), "spine_03", "sinew"), limb([(0.018, -0.012, 1.330), (0.010, 0.030, 1.372)], [0.012, 0.010], "spine_03", "sinew", melt=0.012), *nail((0.012, -0.036, 1.305), (-0.35, -1, 0.35), 0.046, "spine_03")]
    return Made([Piece(Clay(heart), PLAIN, 0.0036, 110)], {"iron": IRON, "sinew": sinew}, side=256)


def spiked_plate(build: Build) -> Made:
    """Three plates down the left shoulder, two spikes on the uppermost."""
    lames = shoulder_lames(build.at("upperarm_l"), build.at("lowerarm_l"), 1.0, ("clavicle_l", "upperarm_l"))
    return Made([Piece(Clay(lames), PLAIN, 0.0036, 300)], {**grim.PAINTS, "iron": IRON}, side=512)


PIECES: dict[str, Callable[[Build], Made]] = {
    "body": bones,
    "head-skull": skull,
    "head-skull-nailed": nailed_skull,
    "rags": loin_rags,
    "collar-chain": collar_and_chain,
    "nailed-heart": nailed_heart,
    "shoulder-spikes": spiked_plate,
}
"""What is made for a skeleton alone, or another way than for the living."""
