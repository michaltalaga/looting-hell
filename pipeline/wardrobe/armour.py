"""Bits of plate, rusted and picked up off battlefields."""
import numpy as np

import grim
from build import Build
from cloth import Wearer, above, below, either, neck_opening
from figure import Piece
from forms import Clay, ball, both, facing, limb, shaped, trimmed, unit
from model import Made
from noise import cloudy
from paint import rise


def shoulder_plate(wearer: Wearer) -> Made:
    """One great shoulder plate with two lames under it, strapped across the chest."""
    build = wearer.build
    shoulder, elbow = build.at("upperarm_l"), build.at("lowerarm_l")
    down = unit(elbow - shoulder)
    size = build.shape.shoulder / 0.043
    out = unit(np.array((0.75, 0, 0.66)))
    axes = facing((0, 1, 0), out)
    held = ("clavicle_l", "upperarm_l")

    def dented(points: np.ndarray) -> np.ndarray:
        return 0.0045 * (cloudy(points, 0.05, 61) - 0.5)

    def lame(along: float, radii: tuple[float, float, float], length: float, bones: tuple[str, ...]) -> list:
        at = shoulder + along * size * down
        egg = ball(at, np.array(radii) * size, bones, "iron", axes)
        return [shaped(trimmed(egg, at + length * size * down, down), dented, 0.004)]

    plates = [
        *lame(0.095, (0.090, 0.092, 0.080), 0.050, ("upperarm_l",)),
        *lame(0.055, (0.096, 0.098, 0.086), 0.042, ("upperarm_l",)),
        *lame(0.006, (0.102, 0.106, 0.094), 0.038, held),
    ]
    rim = [limb([shoulder + size * (0.040 * down + 0.098 * (np.cos(turn) * axes[:, 1] + np.sin(turn) * axes[:, 0]) * (1, 1, 1)) for turn in np.linspace(-1.35, 1.35, 7)], [0.0055] * 7, held, "iron", rounds=3)]
    rivets = [ball(shoulder + size * (0.020 * down + 0.102 * (np.cos(turn) * axes[:, 1] * 1.0 + np.sin(turn) * out * 0.93)), 0.0065, held, "brass") for turn in (0.35, 0.95, 1.57, 2.19, 2.79)]
    chest = np.array((0.0, 0.0, shoulder[2] - 0.075))
    slope = unit(np.array((0.62, 0.0, -0.78)) @ np.array([[0, 0, 1], [0, 1, 0], [1, 0, 0]], np.float32))

    def band(points: np.ndarray) -> np.ndarray:
        away = np.abs((points - chest) @ slope) - 0.0135
        return np.maximum(away, points[:, 0] - shoulder[0] + 0.02)

    strap = wearer.over(PLATE_THICK + 0.0045, "strap", (-0.24, -0.29, chest[2] - 0.22), (shoulder[0], 0.24, shoulder[2] + 0.09), lambda points: bulge(plate_waist(build), points), band)
    return Made([
        Piece(Clay([*plates, *rim, *rivets]), "plain", 0.0040, 380, unseen=lambda points: wearer.skin.distance(points) < 0.004),
        Piece(Clay([strap]), "plain", 0.0040, 130, unseen=lambda points: wearer.skin.distance(points) < 0.010),
    ], grim.PAINTS, side=512)


PLATE_THICK = 0.0235
"""How far off the skin a breastplate lies, in metres."""


ARMPIT = 0.120
"""How far under the shoulder's joint a breastplate's armhole ends, in metres."""


def plate_waist(build: Build) -> float:
    return float(build.at("spine_02")[2]) + 0.050


def bulge(waist: float, points: np.ndarray) -> np.ndarray:
    """How a breastplate is beaten out in front: a ridge down the middle, and a belly over the waist."""
    x, y, z = points.T
    return (0.012 * rise(np.abs(x), 0.045, 0.0) + 0.010 * rise(np.abs(z - waist - 0.09), 0.12, 0.0)) * (y < 0)


def breastplate(wearer: Wearer) -> Made:
    """A breast and back plate, dented and rusting, buckled at the sides."""
    build = wearer.build
    waist, shoulder, foot = plate_waist(build), build.at("upperarm_l"), build.at("neck_01")

    def beaten(points: np.ndarray) -> np.ndarray:
        x, y, z = points.T
        rim = 0.0050 * np.maximum(rise(z, waist + 0.016, waist + 0.008), rise(rims(points), -0.016, -0.009))
        knock = 0.013 * np.exp(-(((x + 0.055) / 0.030) ** 2 + ((z - waist - 0.13) / 0.035) ** 2)) * (y < 0)
        return bulge(waist, points) + rim - knock + 0.0030 * (cloudy(points, 0.05, 63) - 0.5)

    def armholes(points: np.ndarray) -> np.ndarray:
        x, _, z = points.T
        # Only as far down as the armpit: under it the plates meet at the sides.
        hole = np.minimum(np.abs(x) - shoulder[0] + 0.024 - 0.20 * (z - shoulder[2]), z - shoulder[2] + ARMPIT)
        return np.where(np.abs(x) > 0.05, hole, -9.0)

    neckline = neck_opening(wearer.build, 0.036, 0.045)

    def rims(points: np.ndarray) -> np.ndarray:
        return np.maximum(armholes(points), neckline(points))

    def seam(points: np.ndarray) -> np.ndarray:
        """The gap at each side between breast and back."""
        return np.where(points[:, 2] < shoulder[2] - 0.02, 0.0035 - np.abs(points[:, 1] - build.ring(shoulder[2] - 0.1)[1]), -9.0)

    plate = wearer.over(PLATE_THICK, "iron", (-0.24, -0.28, waist - 0.02), (0.24, 0.24, foot[2] + 0.05), beaten, either(rims, below(waist), above(foot[2] + 0.03), seam))
    buckles = []
    for high in (waist + 0.050, waist + 0.120):
        wide, back, _ = build.ring(high)
        buckles += both(limb([(wide + 0.029, back - 0.042, high), (wide + 0.034, back, high + 0.002), (wide + 0.029, back + 0.042, high)], [(0.0095, 0.0045)] * 3, wearer.bones, "strap", wide=(0, 0, 1), follow=wearer.follow), ball((wide + 0.036, back - 0.012, high), (0.0050, 0.0100, 0.0110), wearer.bones, "brass", follow=wearer.follow))
    return Made([
        Piece(Clay([plate]), "plain", 0.0046, 640, unseen=lambda points: wearer.skin.distance(points) < 0.013),
        Piece(Clay(buckles), "plain", 0.0036, 140),
    ], grim.PAINTS, side=768)
