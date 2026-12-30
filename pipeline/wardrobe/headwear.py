"""Hats, for human heads: each made about the head's own middle, large enough for hair under it."""
import numpy as np

import grim
from build import Build
from cloth import Wearer, either, tatters
from figure import Piece
from forms import Clay, Form, ball, both, facing, hoop, limb, melted, placed, shaped, trimmed
from garments import creased
from model import Made
from noise import cloudy
from paint import Coat, Spots, mix, rise

EDGE_HIGH = 0.052
"""How high up a head a hat's brim is."""


TILT = np.radians(9)
LIFT = np.array((0, 0.004, 0.012), np.float32)
TILTED = np.array([[1, 0, 0], [0, np.cos(TILT), np.sin(TILT)], [0, -np.sin(TILT), np.cos(TILT)]], np.float32)
"""A hat is worn pushed back a little, so that the eyes are seen from above."""


def upright(own: np.ndarray) -> np.ndarray:
    """Points of a head as those of the hat on it."""
    return (own - LIFT) @ TILTED


def set_back(build: Build, forms: list[Form]) -> list[Form]:
    return build.head.put([placed(form, LIFT, 1.0, TILTED) for form in forms])


def candle(at: tuple[float, float, float], high: float, thick: float, lean: tuple[float, float] = (0, 0)) -> list[Form]:
    """A lit candle standing in its own wax."""
    foot = np.array(at, np.float32)
    top = foot + (lean[0], lean[1], high)
    drips = [limb([top + thick * 0.85 * np.array((np.cos(turn), np.sin(turn), -0.1)), foot + (1.05 * thick) * np.array((np.cos(turn), np.sin(turn), 0)) + (0, 0, high * share)], [thick * 0.24, thick * 0.36], "head", "wax", melt=0.004) for turn, share in ((0.4, 0.45), (2.3, 0.2), (4.2, 0.55), (5.4, 0.3))]
    return [
        limb([foot - (0, 0, 0.004), top], [thick * 1.08, thick], "head", "wax", melt=0.004),
        *drips,
        ball(foot + (0, 0, 0.001), (thick * 2.1, thick * 1.9, thick * 0.75), "head", "wax", melt=0.006),
        limb([top + (0, 0, 0.001), top + (0.0010, 0, 0.012), top + (0.0025, 0, 0.032)], [thick * 0.42, thick * 0.56, 0.0010], "head", "flame"),
    ]


def kettle_hat(build: Build) -> Made:
    """A foot soldier's kettle hat, dented and rusted through, with candles stuck to its brim by their own wax."""

    def dents(points: np.ndarray) -> np.ndarray:
        knock = np.linalg.norm((points - (0.075, -0.055, 0.125)) / (0.040, 0.035, 0.030), axis=-1)
        return 0.0050 * (cloudy(points, 0.06, 71) - 0.5) - 0.012 * rise(knock, 1.0, 0.0)

    def brim(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        out = np.hypot(x / 0.158, (y - 0.010) / 0.182)
        droop = EDGE_HIGH + 0.012 - 0.036 * np.clip(out, 0, 1.2) ** 2 + 0.006 * np.sin(np.arctan2(x, y) * 3 + 0.5)
        torn = 0.05 * rise(cloudy(points * (1, 1, 0), 0.045, 73), 0.60, 0.72)
        rim = 0.0030 * rise(out, 0.93, 0.985)
        return np.maximum(np.abs(z - droop) * 0.94 - 0.0042 - rim, (out - 1 + torn) * 0.15)

    crown = trimmed(ball((0, 0.012, 0.055), (0.0975, 0.1190, 0.0980), "head", "iron"), (0, 0, EDGE_HIGH), (0, 0, -1))

    def ridge(points: np.ndarray) -> np.ndarray:
        return 0.0060 * rise(np.abs(points[:, 0]), 0.0100, 0.0030)

    forms = [
        shaped(crown, lambda points: dents(points) + ridge(points), 0.012),
        Form(brim, np.array((-0.170, -0.185, 0.005), np.float32), np.array((0.170, 0.205, 0.085), np.float32), ("head",), "iron", melt=0.008),
        *[ball((np.sin(turn) * 0.103, 0.012 - np.cos(turn) * 0.125, EDGE_HIGH + 0.016), 0.0058, "head", "iron", melt=0.002) for turn in np.linspace(0, 2 * np.pi, 10, endpoint=False) + 0.3],
    ]
    lights = [*candle((0.112, -0.060, 0.045), 0.058, 0.0125, (0.004, -0.002)), *candle((0.078, -0.112, 0.043), 0.034, 0.0140), *candle((-0.122, 0.030, 0.045), 0.044, 0.0130, (-0.004, 0.003)), *candle((0.010, 0.030, 0.150), 0.040, 0.0135)]

    def hidden(points: np.ndarray) -> np.ndarray:
        """The hat is a solid lump: its flat foot is inside the head."""
        own = upright(build.head.own(points))
        return (np.hypot(own[:, 0] / 0.074, (own[:, 1] - 0.012) / 0.094) < 1.0) & (own[:, 2] < EDGE_HIGH + 0.010)

    return Made([Piece(Clay(set_back(build, forms)), "plain", 0.0036, 480, unseen=hidden), Piece(Clay(set_back(build, lights)), "plain", 0.0024, 240)], grim.PAINTS, side=512)


def on_head(points: np.ndarray, wide: float, deep: float, high: float) -> np.ndarray:
    """How far a head's own points are from an egg round its skull, near enough."""
    return (np.linalg.norm((points - (0, 0.012, 0.030)) / (wide, deep, high), axis=-1) - 1) * min(wide, deep, high)


def coif(build: Build) -> Made:
    """A grubby linen coif, its strings hanging loose."""

    def cap(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        gathers = 0.0030 * np.sin(np.arctan2(x, z - 0.02) * 26) * rise(y, 0.02, 0.09)
        ears = -0.050 - 0.45 * np.maximum(0.030 - y, 0) - z
        opening = -(y + 0.052 + 0.10 * np.maximum(z - 0.02, 0) - 0.35 * np.maximum(z - 0.055, 0)) * 0.9
        lump = on_head(points, 0.0950, 0.1160, 0.1080) - gathers - 0.0040 * cloudy(points, 0.035, 77)
        return np.maximum.reduce([lump, ears, opening])

    def on_edge(side: int, turn: float) -> tuple[float, float, float]:
        z = 0.022 + 0.112 * np.sin(turn)
        return side * 0.090 * np.cos(turn), -0.050 - 0.10 * max(z - 0.02, 0) + 0.35 * max(z - 0.055, 0), z

    band = [limb([on_edge(side, turn) for turn in np.linspace(-0.62, np.pi / 2, 7)], [0.0062] * 7, "head", "cloth", melt=0.004) for side in (1, -1)]
    strings = [limb([(side * 0.074, -0.046, -0.052), (side * 0.064, -0.064, -0.100), (side * 0.050, -0.082, -0.165), (side * 0.054, -0.086, -0.225)], [0.0042, 0.0038, 0.0036, 0.0020], ("head", "neck_01"), "cloth") for side in (1, -1)]
    lump = Form(cap, np.array((-0.105, -0.12, -0.07), np.float32), np.array((0.105, 0.14, 0.15), np.float32), ("head",), "cloth")

    def hidden(points: np.ndarray) -> np.ndarray:
        return on_head(build.head.own(points), 0.0890, 0.1100, 0.1020) < 0

    return Made([Piece(Clay(build.head.put([lump, *band])), "dyed", 0.0036, 460, unseen=hidden), Piece(Clay(build.head.put(strings)), "dyed", 0.0030, 90)], {**grim.PAINTS, "cloth": grim.cloth(1.0, seed=18)}, side=512)


def candle_crown(build: Build) -> Made:
    """An iron ring hammered into a crown, a candle burning on every spike."""
    ring = hoop((0, 0.012, 0.066), (0, -0.10, 1), (0.0920, 0.1140), 0.0060, 0.0220, "head", "iron", up=(0, 1, 0.1))
    lights = []
    for index, turn in enumerate(np.linspace(0, 2 * np.pi, 7, endpoint=False)):
        way = np.array((np.sin(turn) * 0.0985, 0.012 - np.cos(turn) * 0.1205, 0.074 - 0.012 * -np.cos(turn)))
        lights += candle(tuple(way), 0.040 + 0.020 * abs(np.sin(index * 2.3)), 0.0110 + 0.002 * (index % 2), (0.003 * np.sin(index), 0))
    return Made([Piece(Clay(build.head.put([shaped(ring, lambda points: 0.002 * (cloudy(points, 0.03, 5) - 0.5), 0.002)])), "plain", 0.0030, 200), Piece(Clay(build.head.put(lights)), "plain", 0.0024, 480)], grim.PAINTS, side=512)


MASK = np.array(((0, -0.004, -0.018), (0.0860, 0.1260, 0.1160)), np.float32)
MASK_CHIN = np.array(((0, -0.076, -0.088), (0.0440, 0.0430, 0.0460)), np.float32)
"""The two eggs an iron mask is beaten into, its face and its chin: their middles and radii."""


def egg(points: np.ndarray, middle: np.ndarray, radii: np.ndarray) -> np.ndarray:
    """About how far points are from an egg."""
    return (np.linalg.norm((points - middle) / radii, axis=-1) - 1) * float(min(radii))


def iron_mask(build: Build) -> Made:
    """A penitent's iron mask, riveted, with slits to see through and holes to breathe."""

    def plate(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        lump = melted(egg(points, *MASK), egg(points, *MASK_CHIN), 0.030)
        nose = 0.016 * np.exp(-((x / 0.014) ** 2 + ((z + 0.022) / 0.034) ** 2))
        brow = 0.0045 * rise(np.abs(z - 0.034), 0.010, 0.004)
        edge = np.maximum.reduce([y + 0.022, z - 0.088 + 1.6 * np.maximum(np.abs(x) - 0.03, 0) ** 1.3, -0.128 - z + 0.9 * np.abs(x)])
        rim = 0.0032 * rise(edge, -0.012, -0.007)
        return np.maximum(lump - nose - brow - rim, edge * 0.8)

    mask = Form(plate, np.array((-0.100, -0.165, -0.145), np.float32), np.array((0.100, 0.01, 0.105), np.float32), ("head",), "iron")
    slits = both(ball((0.0330, -0.120, 0.0090), (0.0215, 0.0300, 0.0052), "head", "hollow", facing((0.25, -1, 0), (0.12, 0, 1)), cut=True))
    holes = np.array([(x, z) for z, row in ((-0.062, (-0.024, -0.008, 0.008, 0.024)), (-0.078, (-0.016, 0, 0.016)), (-0.094, (-0.008, 0.008))) for x in row])

    def pierced(spots: Spots) -> Coat:
        """Iron with its breathing holes only painted: cut out, they would take a third of the mask's triangles."""
        coat, own = grim.iron(spots), build.head.own(spots.at)
        away = np.min([np.hypot(own[:, 0] - x, own[:, 2] - z) for x, z in holes], 0)
        hole = rise(away, 0.0046, 0.0036) * (own[:, 1] < -0.05)
        return Coat(mix(coat.colour, grim.HOLLOW, hole), coat.rough, coat.metal * (1 - hole), coat.relief - 0.0030 * hole)

    rivets = both(*[ball((x, y, z), 0.0052, "head", "brass") for x, y, z in ((0.074, -0.052, 0.046), (0.080, -0.044, -0.004), (0.070, -0.058, -0.056))])
    straps = [hoop((0, 0.006, 0.040), (0, 0.10, 1), (0.0880, 0.1130), 0.0075, 0.0150, "head", "strap", up=(0, 1, -0.1)), hoop((0, 0.006, -0.024), (0, -0.25, 1), (0.0840, 0.1090), 0.0075, 0.0130, "head", "strap", up=(0, 1, 0.25))]
    back = [trimmed(strap, (0, -0.030, 0), (0, -1, 0)) for strap in straps]

    def hidden(points: np.ndarray) -> np.ndarray:
        own = build.head.own(points)
        return (np.minimum(egg(own, *MASK), egg(own, *MASK_CHIN)) < -0.006) & (own[:, 1] < -0.02)

    return Made([Piece(Clay(build.head.put([mask.but(paint="mask"), *slits, *rivets])), "plain", 0.0024, 540, unseen=hidden), Piece(Clay(build.head.put(back)), "plain", 0.0032, 100)], {**grim.PAINTS, "mask": pierced}, side=512)


def hood(wearer: Wearer) -> Made:
    """A deep, ragged hood with a cape over the shoulders."""
    build = wearer.build
    place, foot = build.head, build.at("neck_01")
    across = float(build.at("upperarm_l")[0]) + 0.050
    low = float(build.at("upperarm_l")[2]) - 0.085

    def cowl(points: np.ndarray) -> np.ndarray:
        own = place.own(points)
        x, y, z = own.T
        lump = (np.linalg.norm((own - (0, 0.004, 0.012)) / (0.1080, 0.1300, 0.1420), axis=-1) - 1) * 0.108
        tail = (np.linalg.norm((own - (0, 0.105, 0.075)) / (0.060, 0.070, 0.075), axis=-1) - 1) * 0.060
        close = np.maximum(0.05 - np.abs(lump - tail), 0) / 0.05
        whole = np.minimum(lump, tail) - close * close * 0.0125
        folds = 0.0075 * creased(own, 0.050, 31)
        face = -(y + 0.092 + 0.10 * np.maximum(z - 0.03, 0) - 0.55 * np.maximum(np.abs(x) - 0.055, 0)) * 0.95
        return np.maximum.reduce([whole - folds, face, -0.115 - z]) * place.size

    top = Form(cowl, place.there((-0.13, -0.14, -0.13)), place.there((0.13, 0.20, 0.19)), ("neck_01", "head"), "cloth", follow=lambda points: np.stack([1 - (share := rise(place.own(points)[:, 2], -0.115, -0.045)), share], -1))

    def edge(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        turn = np.arctan2(x, -(y - foot[1]))
        return low + 0.020 - 0.05 * np.abs(np.cos(turn)) + 0.060 * tatters(turn * 24 / (2 * np.pi), 23) - z

    cape = wearer.over(0.0360, "cloth", (-across - 0.14, -0.30, low - 0.10), (across + 0.14, 0.30, foot[2] + 0.06), lambda points: 0.012 * creased(points, 0.050, 33) + 0.006 * np.sin(np.arctan2(points[:, 0], points[:, 1]) * 14), either(edge, wearer.arm_end(0.42, 0.05, 0.11)), melt=0.045)

    chin_room = place.put([ball((0, -0.102, -0.094), (0.056, 0.052, 0.047), "head", "cloth", melt=0.012, cut=True)])

    def hidden(points: np.ndarray) -> np.ndarray:
        own = place.own(points)
        inside = (np.linalg.norm((own - (0, 0.004, 0.012)) / (0.1010, 0.1230, 0.1350), axis=-1) < 1.0) & (own[:, 2] > -0.10)
        return inside | ((points[:, 2] < foot[2] + 0.02) & (wearer.skin.distance(points) < 0.024))

    return Made([Piece(Clay([top, cape, *chin_room]), "dyed", 0.0052, 720, unseen=hidden)], {**grim.PAINTS, "cloth": grim.cloth(2.0, seed=24)}, side=768)


def wet_cloth(build: Build) -> Made:
    """A folded cloth laid wet over a goat's forehead and eyes, its ends hanging down beside the face."""
    over = [(-0.086, 0.004, -0.040), (-0.080, -0.030, 0.012), (-0.052, -0.066, 0.052), (0, -0.082, 0.070), (0.052, -0.066, 0.052), (0.080, -0.030, 0.012), (0.090, 0.006, -0.056)]

    def folds(points: np.ndarray) -> np.ndarray:
        return 0.0030 * creased(points, 0.030, 47) + 0.0022 * np.sin((points[:, 2] - points[:, 1]) * 190)

    laid = shaped(limb(over, [(0.0100, 0.0330)] * 2 + [(0.0105, 0.0360)] * 3 + [(0.0100, 0.0330)] * 2, "head", "cloth", wide=(0, -0.75, 0.66)), folds, 0.006)
    return Made([Piece(Clay(build.head.put([laid])), "plain", 0.0032, 260)], {**grim.PAINTS, "cloth": grim.cloth(1.0, seed=33)}, side=256)
