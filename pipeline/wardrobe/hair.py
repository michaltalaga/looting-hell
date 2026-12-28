"""Hair that fits every human head: matted, braided or cropped, of a grey-brown that any colour can be laid over."""
from typing import Any

import numpy as np

from build import Build
from forms import Form, ball, both, hoop, limb, shaped
from noise import blotches, cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise

HAIR = "hair"
DARK, MIDDLE, LIGHT, DUST = rgb("#4a403a"), rgb("#9a8c80"), rgb("#d8ccc0"), rgb("#8b7a66")
HAIRLINE = np.array([(0.0, 0.080), (0.40, 0.082), (0.85, 0.066), (1.10, 0.036), (1.30, -0.004), (1.45, -0.012), (1.62, 0.030), (1.95, 0.016), (2.35, -0.050), (np.pi, -0.085)])
"""How low hair comes on a head, by the way round it from its front, in radians."""
CROWN = np.array([0, 0.045, 0.115], np.float32)
"""Where hair grows out from, on a head."""


def hair_paint(spots: Spots) -> Coat:
    fine, locks = strands(spots.at, spots.grain, 0.0024, 0.034), strands(spots.at, spots.grain, 0.0095, 0.085, 3)
    colour = mix(DARK, MIDDLE, rise(locks, 0.12, 0.55))
    colour = mix(colour, LIGHT, 0.55 * rise(locks, 0.62, 0.95) + 0.25 * rise(fine, 0.7, 1.0))
    colour = mix(colour, DUST, 0.35 * rise(cloudy(spots.at, 0.05, 13), 0.55, 0.8))
    return Coat(colour * (0.78 + 0.34 * fine)[:, None], 0.72, 0, 0.0012 * fine + 0.0034 * locks)


def round_head(points: np.ndarray) -> np.ndarray:
    return np.arctan2(np.abs(points[:, 0]), -(points[:, 1] - 0.010))


def from_crown(points: np.ndarray) -> np.ndarray:
    """Hair falls from the crown, over the skull and down."""
    way = points - CROWN
    way = way + np.array((0, 0, -1.4)) * np.linalg.norm(way, axis=-1, keepdims=True)
    return way / np.maximum(np.linalg.norm(way, axis=-1, keepdims=True), 1e-6)


def cap(thick: float = 0.0075, line: np.ndarray = HAIRLINE, wild: float = 1.0) -> Form:
    """Hair lying over the skull down to its line."""
    lump = ball((0, 0.013, 0.034), (0.0755 + thick, 0.0985 + thick, 0.0900 + thick), "head", HAIR, grain=from_crown)

    def combed(points: np.ndarray) -> np.ndarray:
        low = np.interp(round_head(points), line[:, 0], line[:, 1]) + 0.0015 * wild * np.sin(points[:, 0] * 200)
        locks = 0.0026 * wild * np.sin(np.arctan2(points[:, 0], points[:, 1] - CROWN[1]) * 19)
        flat = thick * rise(points[:, 2] - low, 0.040, 0.0)
        return np.maximum(lump.distance(points) - locks + flat, (low - points[:, 2]) * 0.75)

    return lump.but(distance=combed)


def lock(places: list[tuple[float, float, float]], thick: list[float], flat: float = 0.55, bones: tuple[str, ...] = ("head",), **more: Any) -> Form:
    """A matted lock of hair: a flat tail, its end in a point."""
    line = np.array(places)
    out = line.mean(0) - (0, 0.01, line.mean(0)[2])
    across = np.cross(out / np.linalg.norm(out), (0, 0, 1))
    return limb(places, [(size, size * flat) for size in thick], bones, HAIR, wide=across, rounds=4, **more)


HANGING = ("head", "neck_01", "spine_03")


def matted() -> list[Form]:
    """Long, filthy hair hanging in ropes, drawn back off the face."""
    ropes = [
        # angle round the head, how low it hangs, how far it stands off, its thickness
        (1.02, -0.185, 0.008, 0.0085), (1.20, -0.250, 0.015, 0.0135), (1.42, -0.170, 0.024, 0.0130), (1.58, -0.275, 0.016, 0.0190), (1.92, -0.215, 0.026, 0.0165), (2.16, -0.295, 0.018, 0.0220), (2.52, -0.240, 0.028, 0.0180), (2.80, -0.310, 0.018, 0.0235), (3.10, -0.265, 0.012, 0.0230),
    ]
    found = []
    for index, (turn, low, off, thick) in enumerate(ropes):
        for side in (1, -1):
            odd = np.sin(index * 5.1 + side * 1.7)
            bottom = low * (1 + 0.13 * odd)
            way = np.array((side * np.sin(turn + 0.05 * odd), -np.cos(turn + 0.05 * odd)))
            flare = 0.012 * np.cos(index * 3.3 + side)

            def at(wide: float, deep: float, high: float, way: np.ndarray = way) -> tuple[float, float, float]:
                return (wide * way[0], 0.012 + deep * way[1], high)

            line = [at(0.050, 0.066, 0.092), at(0.074 + 0.6 * off, 0.094 + 0.6 * off, 0.045), at(0.077 + off, 0.096 + off, -0.012), at(0.073 + 1.1 * off, 0.086 + 1.2 * off, -0.085), at(0.070 + 1.5 * off + flare, 0.076 + 1.5 * off + flare, bottom)]
            found.append(lock(line, [thick * 0.6, thick * 0.95, thick, thick * 0.86, thick * 0.14], flat=0.62, bones=HANGING, melt=0.007))
    return [cap(0.0085, wild=0.5), *found]


def braided() -> list[Form]:
    """Two tight braids over the shoulders, the hair drawn back from a middle parting."""

    def plaited(form: Form) -> Form:
        return shaped(form, lambda points: 0.0042 * np.abs(np.sin(points[:, 2] * 190 + np.sign(points[:, 0]) * 0.8)) - 0.002, 0.004)

    places = [(0.062, 0.052, -0.040), (0.082, 0.040, -0.085), (0.088, 0.000, -0.140), (0.086, -0.046, -0.200), (0.080, -0.062, -0.265)]
    braid = plaited(limb(places, [0.0165, 0.0165, 0.0155, 0.0140, 0.0110], HANGING, HAIR, melt=0.012))
    tail = limb([(0.080, -0.062, -0.266), (0.079, -0.064, -0.290), (0.080, -0.060, -0.318)], [0.0100, 0.0125, 0.0030], HANGING, HAIR)
    tie = hoop((0.080, -0.062, -0.267), (0, 0.1, 1), (0.0125, 0.0125), 0.005, 0.011, HANGING, "cord", up=(0, 1, 0))
    return [cap(0.0080, wild=0.6), *both(braid, tail, tie)]


def cropped() -> list[Form]:
    """Hacked off short with a knife, sticking up in tufts."""
    tufts = []
    for index, (turn, tilt) in enumerate([(turn, back) for back, count in ((0.35, 5), (0.80, 9), (1.18, 10)) for turn in np.linspace(0, 2 * np.pi, count, endpoint=False) + back]):
        way = np.array((np.sin(turn) * np.sin(tilt), -np.cos(turn) * np.sin(tilt), np.cos(tilt)))
        if way[1] < -0.55 and way[2] < 0.55:
            continue
        foot = np.array((0, 0.013, 0.034)) + way * (0.0765, 0.0995, 0.0910)
        long = 0.024 + 0.010 * np.sin(index * 2.7)
        lean = np.array((0.4 * np.sin(index * 1.9), 0.5, 0.25))
        tufts.append(limb([foot - 0.010 * way, foot + 0.5 * long * way, foot + long * (way + 0.45 * lean)], [0.0135, 0.0095, 0.0020], "head", HAIR, melt=0.008))
    return [cap(0.0070, wild=1.3), *tufts]


def topknot() -> list[Form]:
    """The sides shaved, the rest twisted into a knot."""
    high = np.array([(0.0, 0.080), (0.85, 0.072), (1.30, 0.062), (1.95, 0.052), (np.pi, 0.030)])
    knot = shaped(ball((0, 0.064, 0.138), (0.0270, 0.0290, 0.0270), "head", HAIR, melt=0.014), lambda points: 0.0035 * np.sin(points[:, 2] * 420 + points[:, 0] * 160), 0.004)
    ends = [limb([(0.004 * side, 0.080, 0.150), (0.016 * side, 0.108, 0.158), (0.026 * side, 0.128, 0.130 + 0.012 * side)], [0.0100, 0.0085, 0.0012], "head", HAIR) for side in (1, -1, 0.2)]
    return [cap(0.0075, high, 0.4), knot, *ends, hoop((0, 0.055, 0.118), (0, 0.35, 1), (0.0180, 0.0180), 0.0055, 0.0100, "head", "cord", up=(0, 1, -0.35))]


def beard() -> list[Form]:
    """A long, matted beard and moustache."""

    def jaw(points: np.ndarray) -> np.ndarray:
        x, _, z = points.T
        lump = (np.linalg.norm((points - (0, -0.040, -0.082)) / (0.0600, 0.0640, 0.0500), axis=-1) - 1) * 0.050
        mouth = 0.0165 - np.hypot(x * 0.55, z + 0.071)
        return np.maximum.reduce([lump, mouth * 0.9, z + 0.030 - 0.30 * np.maximum(np.abs(x) - 0.030, 0)])

    locks = []
    for index, (x, long, thick) in enumerate(((-0.036, 0.075, 0.0150), (-0.018, 0.120, 0.0175), (0.002, 0.165, 0.0195), (0.020, 0.130, 0.0175), (0.037, 0.080, 0.0150))):
        sway = 0.008 * np.sin(index * 2.4)
        front = -0.086 + 0.45 * abs(x)
        locks.append(limb([(x, front + 0.010, -0.092), (x * 1.05 + sway * 0.4, front - 0.006, -0.105 - long * 0.45), (x * 0.8 + sway, front + 0.004, -0.105 - long)], [(thick, thick * 0.72), (thick * 0.85, thick * 0.6), (0.0018, 0.0018)], ("head", "neck_01"), HAIR, melt=0.010))
    moustache = both(limb([(0.003, -0.1010, -0.0520), (0.020, -0.0970, -0.0590), (0.036, -0.0860, -0.0850), (0.038, -0.0860, -0.1080)], [0.0058, 0.0072, 0.0068, 0.0012], "head", HAIR))
    return [Form(jaw, np.array((-0.075, -0.115, -0.140), np.float32), np.array((0.075, 0.03, -0.015), np.float32), ("head",), HAIR), *locks, *moustache]


def cord(spots: Spots) -> Coat:
    return Coat(np.broadcast_to(rgb("#5a4632"), spots.at.shape) * (0.7 + 0.5 * blotches(spots.at, 0.003))[:, None], 0.9)


PAINTS: dict[str, Paint] = {HAIR: hair_paint, "cord": cord}


def on_head(build: Build, forms: list[Form]) -> list[Form]:
    return build.head.put(forms)
