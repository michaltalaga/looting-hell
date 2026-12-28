"""Heads that aren't human, on the same neck as the human ones, and what can be grown on a human head."""
from collections.abc import Callable
from typing import Any

import numpy as np

import grim
from body import SKIN, torso
from build import Build, follows
from cloth import tatters
from figure import Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, shaped
from human import EYE_SIZE, MOUTH, NAPE, WOMAN, beside, face_paint
from joint import above, faded, head_piece, minded
from model import Made
from noise import cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise
from scar import Scar, blinded, through
from skins import BRUISE, FLUSH, dirtied, flesh

FUR, HORN, SNOUT = "fur", "horn", "snout"
RUFF_HIGH = 0.045
"""How far up the neck a ruff reaches, in metres."""
FUR_DARK, FUR_MIDDLE, FUR_LIGHT = rgb("#4d443c"), rgb("#a59a8c"), rgb("#e4dccf")
HORN_DARK, HORN_LIGHT, IVORY = rgb("#2c231b"), rgb("#8f7c60"), rgb("#c9b17e")
RAW = rgb("#4a1512")


def looked_at(build: Build, place: tuple[float, float, float], size: tuple[float, float, float], much: float) -> Callable[[np.ndarray], np.ndarray]:
    """More triangles and paint for the face than for the back of the head."""
    return lambda points: 1 + much * rise(np.linalg.norm((build.head.own(points) - np.array(place)) / np.array(size), axis=-1), 1.2, 0.8)


def fur(spots: Spots) -> Coat:
    """Matted fur, pale enough to be dyed."""
    at = spots.at
    fine, locks = strands(at, spots.grain, 0.0024, 0.024), strands(at, spots.grain, 0.0085, 0.050, 3)
    colour = mix(FUR_DARK, FUR_MIDDLE, rise(locks, 0.15, 0.60))
    colour = mix(colour, FUR_LIGHT, 0.5 * rise(fine, 0.60, 0.95))
    colour = mix(colour, grim.EARTH, 0.55 * rise(cloudy(at, 0.055, 17), 0.52, 0.72))
    return Coat(colour * (0.74 + 0.38 * fine)[:, None], 0.86, 0, 0.0012 * fine + 0.0030 * locks)


def horned(spots: Spots) -> Coat:
    at = spots.at
    ringed = strands(at, spots.grain, 0.006, 0.02, 9)
    colour = mix(HORN_DARK, HORN_LIGHT, 0.75 * rise(cloudy(at, 0.030, 5), 0.40, 0.72))
    return Coat(colour * (0.72 + 0.45 * ringed)[:, None], 0.46, 0, 0.0014 * ringed)


def ivory(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(IVORY, spots.at.shape) * (0.6 + 0.6 * cloudy(spots.at, 0.008, 4))[:, None], 0.35)


def beast_eye(build: Build, middle: np.ndarray, colour: str, flat: float, round_it: float, blind: bool) -> Paint:
    """An eye with a pupil this much wider than high; `blind` when a scar goes through the left one."""

    def paint(spots: Spots) -> Coat:
        left = beside(build.head.own(spots.at)) - middle
        out = left / np.maximum(np.linalg.norm(left, axis=-1, keepdims=True), 1e-6)
        ahead = middle * (1, 1.0, 0) / np.linalg.norm(middle * (1, 1.0, 0))
        side = np.cross(ahead, (0, 0, 1))
        across, up = out @ side, out[:, 2]
        pupil = np.hypot(across / flat, up) / round_it
        found = mix(rgb(colour), rgb("#120a06"), rise(np.hypot(across, up), 0.62, 0.85))
        found = mix(found, rgb("#050303"), rise(pupil, 1.1, 0.9))
        return Coat(blinded(found, spots.at, rise(np.hypot(across, up), 0.62, 0.30)) if blind else found, 0.12)

    return paint


def dark(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(MOUTH * 0.8, spots.at.shape), 0.6)


def ringed(form: Form, foot: np.ndarray, gap: float, deep: float) -> Form:
    """A horn with rings, closer together than a hand's breadth, growing out from its foot."""
    return shaped(form, lambda points: deep * np.sin(np.linalg.norm(points - foot, axis=-1) * 2 * np.pi / gap), deep)


def falling(points: np.ndarray) -> np.ndarray:
    """Fur lies back from the nose and down."""
    way = np.stack([np.sign(points[:, 0]) * 0.25, np.full(len(points), 0.8), np.full(len(points), -0.55)], -1)
    return way / np.linalg.norm(way, axis=-1, keepdims=True)


def ruff(build: Build) -> Piece:
    """Shaggy fur round the foot of the neck, over the place where a furred head meets bare skin."""
    skin = Clay(torso(build))
    foot, _ = build.neck_ring

    def shaggy(points: np.ndarray) -> np.ndarray:
        high, turn = above(build, points), np.arctan2(points[:, 0], foot[1] - points[:, 1])
        thick = 0.004 + 0.016 * rise(high, RUFF_HIGH, 0.0) + 0.004 * np.sin(turn * 17 + 40 * high)
        torn = tatters(turn * 26 / (2 * np.pi), 41)
        out = np.hypot(points[:, 0], points[:, 1] - foot[1])
        return np.maximum.reduce([skin.distance(points, 0.05) - thick, high - RUFF_HIGH, (-0.020 - 0.045 * torn - high) * 0.6, out - 0.095 - 0.030 * torn])

    reach = np.array((0.20, 0.20, 0.14), np.float32)
    form = Form(shaggy, foot - reach, foot + reach, tuple(build.bones), FUR, grain=falling, follow=follows(skin, build.bones))
    return Piece(Clay([form]), "dyed", 0.0040, 340, unseen=lambda points: skin.distance(points, 0.05) < 0.003)


GOAT_EYE = np.array([0.0480, -0.0500, 0.0330], np.float32)


GOAT_SCAR = Scar([(0.030, 0.000, 0.098), (0.045, -0.030, 0.062), (0.052, -0.052, 0.033), (0.045, -0.085, -0.012), (0.034, -0.112, -0.052)], seen=(1, 0, 0), wide=1.8)
"""Down the left of its face, since a goat's eyes look sideways."""


def goat(build: Build, scar: bool = False) -> Made:
    """A black goat with great horns swept back and a filthy beard."""
    furred: dict[str, Any] = {"grain": falling}
    head = [
        ball((0, 0.004, 0.030), (0.0600, 0.0800, 0.0700), "head", FUR, **furred),
        limb([(0, -0.030, 0.026), (0, -0.095, -0.006), (0, -0.165, -0.046), (0, -0.196, -0.066)], [(0.0480, 0.0480), (0.0370, 0.0390), (0.0300, 0.0290), (0.0260, 0.0215)], "head", FUR, melt=0.030, **furred),
        limb([(0, -0.010, -0.050), (0, -0.090, -0.066), (0, -0.168, -0.096)], [(0.0380, 0.0300), (0.0260, 0.0200), (0.0180, 0.0125)], "head", FUR, melt=0.022, **furred),
        *both(
            limb([(0.012, -0.200, -0.086), (0.031, -0.165, -0.078), (0.036, -0.115, -0.050)], [0.0030, 0.0034, 0.0018], "head", "dark", melt=0.004, cut=True),
            ball((0.0125, -0.2150, -0.0590), (0.0050, 0.0110, 0.0062), "head", "dark", facing((0.5, -1, 0.1), (0.3, 0, 1)), melt=0.004, cut=True),
            ball(GOAT_EYE + (0.004, -0.002, 0), (0.0120, 0.0200, 0.0150), "head", FUR, melt=0.012, cut=True),
            limb([GOAT_EYE + (-0.006, -0.028, 0.006), GOAT_EYE + (0.004, -0.008, 0.017), GOAT_EYE + (0.006, 0.020, 0.012)], [0.0070, 0.0095, 0.0080], "head", FUR, melt=0.012, **furred),
            ball((0.0370, -0.0650, -0.0180), (0.0170, 0.0360, 0.0190), "head", FUR, melt=0.020, **furred),
            limb([(0.050, 0.020, 0.052), (0.092, 0.030, 0.044), (0.140, 0.030, 0.010), (0.158, 0.026, -0.020)], [(0.0110, 0.0110), (0.0090, 0.0220), (0.0070, 0.0190), (0.0030, 0.0050)], "head", FUR, wide=(0.35, 0, 0.94), melt=0.010),
        ),
    ]
    beard = [limb([(0, -0.150, -0.100), (0.003, -0.158, -0.150), (-0.004, -0.146, -0.210)], [(0.0170, 0.0150), (0.0150, 0.0130), (0.0020, 0.0020)], "head", FUR, melt=0.012), limb([(0.012, -0.120, -0.090), (0.014, -0.122, -0.135), (0.010, -0.112, -0.172)], [0.0110, 0.0100, 0.0016], "head", FUR, melt=0.010)]
    mane = [limb([(0, 0.055, 0.075), (0, 0.100, 0.010), (0, 0.090, -0.060), (0, 0.072, -0.110)], [(0.022, 0.016), (0.046, 0.024), (0.052, 0.024), (0.036, 0.014)], ("head", "neck_01"), FUR, melt=0.030)]
    horns = []
    for line in ([(0.026, -0.004, 0.080), (0.040, 0.012, 0.150), (0.068, 0.070, 0.205), (0.106, 0.140, 0.196), (0.142, 0.180, 0.150)],):
        horns += both(ringed(limb(line, [0.0205, 0.0190, 0.0160, 0.0105, 0.0016], "head", HORN, rounds=6), np.array(line[0], np.float32), 0.017, 0.0016))
    eyes = both(ball(GOAT_EYE, 0.0150, "head", "eye"))
    face = GOAT_SCAR.on(fur, build.head.own) if scar else fur
    paints = {**grim.PAINTS, SKIN: face, FUR: face, HORN: horned, "dark": dark, "eye": beast_eye(build, GOAT_EYE, "#c98f1f", 2.6, 0.24, scar)}
    return Made([
        head_piece(build, build.head.put([*head, *beard, *mane]), "dyed", 0.0030, 1350),
        ruff(build),
        Piece(Clay(build.head.put(horns)), "plain", 0.0036, 420),
        Piece(Clay(build.head.put(eyes)), "plain", 0.0018, 90, 1.6),
    ], paints, side=768, attention=minded(build, looked_at(build, (0, -0.12, -0.02), (0.07, 0.12, 0.09), 0.8)))


PIG_EYE = np.array([0.0400, -0.0740, 0.0240], np.float32)


def pig(build: Build, scar: bool = False) -> Made:
    """A boar-tusked pig, one ear torn."""
    head = [
        ball((0, 0.012, 0.024), (0.0820, 0.0950, 0.0850), "head", SNOUT, melt=NAPE),
        ball((0, -0.030, -0.030), (0.0760, 0.0700, 0.0700), "head", SNOUT, melt=0.030),
        limb([(0, -0.045, -0.006), (0, -0.105, -0.024), (0, -0.160, -0.034)], [(0.0560, 0.0520), (0.0420, 0.0390), (0.0370, 0.0330)], "head", SNOUT, melt=0.028),
        ball((0, -0.1660, -0.0340), (0.0420, 0.0130, 0.0360), "head", SNOUT, facing((0, -1, 0.16)), melt=0.008),
        limb([(0, -0.030, -0.078), (0, -0.090, -0.080), (0, -0.132, -0.078)], [(0.0480, 0.0300), (0.0340, 0.0210), (0.0230, 0.0130)], "head", SNOUT, melt=0.018),
        *both(
            ball((0.0145, -0.1800, -0.0320), (0.0078, 0.0110, 0.0110), "head", "dark", facing((0, -1, 0.16), (-0.35, 0, 1)), melt=0.004, cut=True),
            limb([(0.010, -0.150, -0.068), (0.036, -0.118, -0.064), (0.056, -0.074, -0.046)], [0.0036, 0.0042, 0.0022], "head", "dark", melt=0.005, cut=True),
            ball((0.0700, -0.0350, -0.0520), (0.0240, 0.0360, 0.0360), "head", SNOUT, melt=0.030),
            ball(PIG_EYE + (0.002, -0.010, 0), (0.0145, 0.0180, 0.0100), "head", SNOUT, melt=0.010, cut=True),
            limb([PIG_EYE + (-0.018, -0.014, 0.010), PIG_EYE + (0.002, -0.010, 0.0135), PIG_EYE + (0.020, 0.008, 0.006)], [0.0080, 0.0092, 0.0070], "head", SNOUT, melt=0.012),
            # Wrinkles over the snout.
            *[limb([(0.004, -0.122 + step * 0.019, 0.012 + step * 0.008), (0.022, -0.116 + step * 0.019, 0.003 + step * 0.008), (0.034, -0.108 + step * 0.019, -0.012 + step * 0.006)], [0.0016, 0.0024, 0.0012], "head", SNOUT, melt=0.008, cut=True) for step in range(3)],
        ),
    ]
    ear = limb([(0.046, 0.016, 0.086), (0.078, -0.012, 0.128), (0.098, -0.060, 0.120), (0.100, -0.096, 0.082)], [(0.0260, 0.0100), (0.0370, 0.0080), (0.0290, 0.0062), (0.0040, 0.0030)], "head", SNOUT, wide=(0.7, 0.45, -0.3), melt=0.014)
    torn = [ball((-0.104, -0.080, 0.086), (0.030, 0.022, 0.030), "head", SNOUT, cut=True), ball((0.122, -0.040, 0.128), 0.0130, "head", SNOUT, cut=True)]
    tusks = both(limb([(0.032, -0.128, -0.068), (0.050, -0.142, -0.050), (0.056, -0.148, -0.018)], [0.0080, 0.0068, 0.0012], "head", "ivory"), limb([(0.024, -0.142, -0.068), (0.032, -0.152, -0.052)], [0.0050, 0.0010], "head", "ivory"))
    ring = hoop((0, -0.182, -0.054), (1, 0, 0), (0.0125, 0.0125), 0.0045, 0.0045, "head", "iron")

    def hide(spots: Spots) -> Coat:
        at = build.head.own(spots.at)
        left = beside(at)
        colour = mix(flesh(spots.at), FLUSH, 0.55 * rise(-at[:, 1], 0.06, 0.16) + 0.25 * rise(cloudy(spots.at, 0.05, 6), 0.5, 0.7))
        around = np.linalg.norm((left - PIG_EYE) / (0.024, 0.030, 0.020), axis=-1)
        colour = mix(colour, BRUISE * 0.7, 0.65 * rise(around, 1.3, 0.5))
        colour = dirtied(colour, spots.at, 0.72)
        bristle = strands(spots.at, spots.grain, 0.0016, 0.012, 12)
        sores = rise(cloudy(spots.at, 0.020, 15), 0.66, 0.74)
        colour = mix(colour, RAW, 0.6 * sores)
        return Coat(colour * (0.84 + 0.22 * bristle)[:, None], 0.50, 0, 0.0010 * bristle + 0.0014 * sores)

    face = through(PIG_EYE).on(hide, build.head.own) if scar else hide
    paints = {**grim.PAINTS, SKIN: faded(build, face), SNOUT: face, "dark": dark, "ivory": ivory, "eye": beast_eye(build, PIG_EYE, "#8a3a22", 1.0, 0.45, scar)}
    return Made([
        head_piece(build, build.head.put([*head, *both(ear), *torn]), "skin", 0.0030, 1600),
        Piece(Clay(build.head.put([*tusks, ring, *both(ball(PIG_EYE, 0.0105, "head", "eye"))])), "plain", 0.0018, 260, 1.5),
    ], paints, side=768, attention=minded(build, looked_at(build, (0, -0.11, -0.01), (0.07, 0.10, 0.08), 0.9)))


SOCKET = np.array([0.0335, -0.0840, 0.0080], np.float32)


def bare_skull(build: Build) -> Made:
    """A dead one's skull on a neck of dried flesh."""
    cranium = [
        ball((0, 0.018, 0.042), (0.0770, 0.0990, 0.0810), "head", "bone"),
        ball((0, -0.030, 0.050), (0.0630, 0.0540, 0.0570), "head", "bone", melt=0.030),
        ball((0, 0.062, -0.003), (0.0550, 0.0510, 0.0410), "head", "bone", melt=0.030),
        limb([(0, -0.042, 0.014), (0, -0.054, -0.021), (0, -0.050, -0.048)], [(0.0440, 0.0360), (0.0390, 0.0340), (0.0320, 0.0340)], "head", "bone", melt=0.020),
        *both(
            limb([(0.006, -0.0860, 0.0330), (0.032, -0.0890, 0.0400), (0.061, -0.0620, 0.0270)], [0.0095, 0.0105, 0.0095], "head", "bone", melt=0.014),
            limb([(0.061, -0.0620, 0.0270), (0.061, -0.0590, 0.0050), (0.056, -0.0620, -0.0150)], [0.0085, 0.0070, 0.0095], "head", "bone", melt=0.008),
            limb([(0.030, -0.0780, -0.0230), (0.056, -0.0620, -0.0160), (0.0730, -0.0200, -0.0090), (0.0740, 0.0160, -0.0030)], [0.0100, 0.0115, (0.0060, 0.0080), (0.0070, 0.0080)], "head", "bone", melt=0.010),
            ball(SOCKET, (0.0205, 0.0420, 0.0185), "head", "hollow", facing((-0.22, 1, 0)), melt=0.004, cut=True),
            ball((0.0068, -0.0980, -0.0230), (0.0066, 0.0300, 0.0140), "head", "hollow", facing((0, 1, 0.15), (0.30, 0, 1)), melt=0.002, cut=True),
        ),
        limb([(0, -0.0900, 0.0290), (0, -0.0960, 0.0130), (0, -0.1030, -0.0020)], [0.0090, 0.0072, 0.0060], "head", "bone", melt=0.008),
    ]

    def row(high: float, half: float, out: float) -> Form:
        """Teeth in a bow: one long lump, its gaps painted."""
        return limb([(0.031 * out, -0.050, high), (0.024 * out, -0.076, high), (0, -0.0905 * out ** 0.3, high), (-0.024 * out, -0.076, high), (-0.031 * out, -0.050, high)], [(half, 0.0060)] * 5, "head", "teeth", wide=(0, 0, 1))

    jaw = [
        limb([(0, -0.0900, -0.0960), (0, -0.0800, -0.1040)], [(0.0190, 0.0140), (0.0220, 0.0120)], "head", "bone"),
        *both(limb([(0.012, -0.0860, -0.0960), (0.034, -0.0600, -0.0930), (0.054, -0.0180, -0.0760), (0.064, -0.0020, -0.0400), (0.067, 0.0000, -0.0140)], [(0.0130, 0.0085), (0.0135, 0.0080), (0.0150, 0.0070), (0.0110, 0.0085), (0.0070, 0.0070)], "head", "bone", wide=(0, 0.3, 1), melt=0.012)),
        row(-0.0790, 0.0085, 0.93),
    ]

    def teeth(spots: Spots) -> Coat:
        own = build.head.own(spots.at)
        turn = np.arctan2(own[:, 0], -(own[:, 1] + 0.040))
        gap = rise(np.abs(turn / 0.215 - np.round(turn / 0.215)), 0.40, 0.48)
        lost = np.isin(np.floor(turn / 0.215 + 0.5), (2, -4)) * (own[:, 2] > -0.068)
        colour = mix(IVORY * 0.95, grim.BONE_BROWN, rise(cloudy(spots.at, 0.010, 7), 0.4, 0.7))
        return Coat(mix(colour, grim.HOLLOW, np.maximum(gap, lost)), 0.45, 0, -0.0030 * np.maximum(gap, lost))

    def skull_bone(spots: Spots) -> Coat:
        coat = grim.bone(spots)
        left = beside(build.head.own(spots.at))
        around = np.linalg.norm((left - SOCKET) * (1, 0.4, 1), axis=-1)
        return Coat(mix(coat.colour, grim.HOLLOW, 0.60 * rise(around, 0.034, 0.018)), coat.rough, 0, coat.relief)

    def withered(spots: Spots) -> Coat:
        along = above(build, spots.at)
        colour = dirtied(flesh(spots.at), spots.at, 0.7)
        sinews = strands(spots.at, spots.grain, 0.0050, 0.060, 21)
        torn = rise(along + 0.030 * (cloudy(spots.at * (1, 1, 0.3), 0.018, 22) - 0.5), 0.036, 0.062)
        colour = mix(colour, RAW * (0.35 + 0.8 * sinews)[:, None], torn)
        return Coat(colour, 0.6 - 0.15 * torn, 0, 0.0030 * sinews * torn)

    paints = {**grim.PAINTS, SKIN: faded(build, withered), "bone": skull_bone, "teeth": teeth}
    return Made([
        head_piece(build, [], "skin", 0.0036, 300),
        Piece(Clay(build.head.put([*cranium, row(-0.0590, 0.0095, 1.0)])), "plain", 0.0026, 1050),
        Piece(Clay(build.head.put(jaw)), "plain", 0.0026, 420),
    ], paints, side=768, attention=minded(build, looked_at(build, (0, -0.08, -0.02), (0.08, 0.07, 0.10), 0.7)))


THIRD = np.array([0.0, -0.0800, 0.0600], np.float32)


def third_eye(build: Build) -> Made:
    """One eye too many, open upright in the middle of the brow, in swollen flesh."""
    at = THIRD
    lids = [
        ball(at + (0, 0.010, 0), (0.0235, 0.0165, 0.0290), "head", "swollen", facing((0, -1, 0.35))),
        ball(at + (0, -0.010, 0.001), (0.0085, 0.0160, 0.0165), "head", "swollen", facing((0, -1, 0.35)), melt=0.006, cut=True),
        *both(limb([at + (0.0010, -0.0045, 0.0200), at + (0.0100, -0.0080, 0.0010), at + (0.0010, -0.0100, -0.0185)], [0.0028, 0.0044, 0.0028], "head", "swollen", melt=0.004)),
    ]
    own = face_paint(build, WOMAN)

    def swollen(spots: Spots) -> Coat:
        coat = own(spots)
        away = np.linalg.norm((build.head.own(spots.at) - at - (0, -0.008, 0)) * (1.5, 0.5, 1), axis=-1)
        colour = mix(coat.colour, rgb("#a5463c"), 0.70 * rise(away, 0.030, 0.012))
        veins = rise(np.abs(cloudy(spots.at, 0.010, 91) - 0.5), 0.035, 0.0)
        return Coat(mix(colour, BRUISE * 0.7, 0.55 * veins), 0.42, 0, 0.0008 * veins)

    def eye(spots: Spots) -> Coat:
        way = (build.head.own(spots.at) - at + (0, 0.001, 0)) / EYE_SIZE
        turn = np.degrees(np.arctan2(np.hypot(way[:, 0], way[:, 2] - 0.30), -way[:, 1]))
        colour = mix(rgb("#e0c9a4"), rgb("#a13c2e"), 0.9 * rise(np.abs(way[:, 2]), 0.35, 0.95))
        colour = mix(mix(colour, rgb("#7a1a08"), rise(turn, 36, 32)), rgb("#e08a1c"), rise(turn, 29, 18))
        pupil = np.hypot(way[:, 0] * 3.2, way[:, 2] - 0.30)
        glint = np.hypot(way[:, 0] - 0.18, way[:, 2] - 0.55)
        return Coat(mix(mix(colour, rgb("#050202"), rise(pupil, 0.34, 0.26)), np.ones(3), 0.9 * rise(glint, 0.14, 0.08)), 0.10)

    return Made([Piece(Clay(build.head.put(lids)), "skin", 0.0016, 220), Piece(Clay(build.head.put([ball(at, EYE_SIZE, "head", "eye")])), "plain", 0.0016, 60, 1.5)], {"swollen": swollen, "eye": eye}, side=256)


def horns(build: Build) -> Made:
    """Two ram's horns, for a head that should have none."""
    line = [(0.044, -0.030, 0.092), (0.082, -0.022, 0.132), (0.128, 0.022, 0.128), (0.140, 0.060, 0.076), (0.124, 0.050, 0.022), (0.116, 0.002, 0.004)]
    grown = both(ringed(limb(line, [0.0220, 0.0210, 0.0180, 0.0140, 0.0085, 0.0012], "head", HORN, rounds=6), np.array(line[0], np.float32), 0.015, 0.0018))
    return Made([Piece(Clay(build.head.put(grown)), "plain", 0.0036, 520)], {HORN: horned}, side=256)
