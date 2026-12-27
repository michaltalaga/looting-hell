"""An archer's quiver, on the back, its feathers over the shoulder of the hand that takes them."""
import grim
import numpy as np
from bows import FEATHER_LONG, Mesh, SHAFT, ash, blade_of, feather, lathe, piece_of
from cloth import Wearer
from figure import Piece
from forms import Clay, Form, Vector, ball, hoop, limb, unit
from garments import CLOAK_OVER, creased, furthest_back, off_clothes
from model import Made
from noise import cloudy
from paint import Coat, Spots, mix, rgb, rise

LONG = 0.43
"""How long it is, in metres: far shorter than the arrows in it, whose heads nobody sees."""
WIDE = 0.046
"""Half its width at the mouth, in metres."""
OUT = 0.115
"""How far the arrows' tails stand out of it, in metres."""
DOWN = (0.31, 0.0, -0.95)
"""Which way it hangs: from behind the right shoulder to the left hip."""
STRAP_OVER = 0.029
"""How far off the skin its strap lies, over a jerkin too, in metres."""
RAW, RAW_STAINED = rgb("#a08a6c"), rgb("#5d3f2c")
BONES = ("spine_03",)
ARROWS = ((0.0, 0.0, 0.010), (0.021, 0.010, 0.000), (-0.020, 0.012, 0.004), (0.010, -0.021, -0.012), (-0.013, -0.019, 0.012), (0.027, -0.012, -0.006))
"""The arrows in it: how far each is from the middle, across and to the back, and how much further it stands out, in metres."""


def mouth_of(wearer: Wearer) -> tuple[np.ndarray, np.ndarray]:
    """Where the middle of its mouth is, and which way it goes from there: as near to the back as the clothes let it."""
    shoulder, tall = wearer.build.at("upperarm_l"), wearer.build.tall
    way = unit(np.array(DOWN, np.float32))
    mouth = np.array((-0.80 * float(shoulder[0]), 0.0, float(shoulder[2]) + 0.012 * tall), np.float32)
    foot = mouth + LONG * way
    behind = furthest_back(wearer, 0.22, float(foot[2]) - 0.02, float(mouth[2]) + 0.03)
    line = mouth + np.linspace(0, LONG, 12)[:, None] * way
    beside = np.stack([line + (across, 0, 0) for across in (-WIDE, 0, WIDE)])
    # Straight, and touching the back in one place or two.
    needed = behind(beside.reshape(-1, 3)).reshape(3, -1).max(0) + WIDE + 0.45 * CLOAK_OVER
    slope, start = np.polyfit(np.linspace(0, LONG, 12), needed, 1)
    start += float(np.max(needed - start - slope * np.linspace(0, LONG, 12)))
    mouth[1] = start
    return mouth, unit(way + np.array((0, slope, 0), np.float32))


def tails(mouth: np.ndarray, way: np.ndarray) -> list[Piece]:
    """The ends of its arrows, as they stand out of it."""
    side = unit(np.cross(way, (0, 1, 0)))
    back = np.cross(side, way)
    pieces = []
    for index, (across, behind, out) in enumerate(ARROWS):
        foot = mouth + across * side + behind * back
        up = unit(-way + 0.9 * across * side + 0.9 * behind * back)
        tail = foot + (OUT + out) * up
        pieces.append(moved(lathe([foot + 0.035 * way, tail], [SHAFT, SHAFT], 4), "shaft"))
        turned = [np.cos(turn) * side + np.sin(turn) * back for turn in np.radians(np.array((0, 120, 240)) + 47 * index)]
        for vane in turned:
            corners = [tail - 0.012 * up + SHAFT * 0.6 * vane, tail - 0.004 * up + 0.024 * vane, tail - (0.004 + FEATHER_LONG * 0.55) * up + 0.024 * vane, tail - (0.012 + FEATHER_LONG * 0.8) * up + SHAFT * 0.6 * vane]
            pieces.append(moved(blade_of(corners, 0.0012 * np.cross(up, vane)), "feather"))
    return pieces


def moved(mesh: Mesh, paint: str) -> Piece:
    """A mesh that goes along with the quiver."""
    piece = piece_of(mesh, "plain", paint)
    return Piece(Clay([form.but(bones=BONES) for form in piece.clay.forms]), piece.mesh, ready=piece.ready)


def raw_hide(spots: Spots) -> Coat:
    """Pale untanned hide, scraped, stained and gone hard: of whom, nobody asks."""
    stains = cloudy(spots.at, 0.060, 73)
    veins = rise(np.abs(cloudy(spots.at, 0.030, 74) - 0.5), 0.020, 0.0)
    colour = mix(mix(RAW, RAW_STAINED, rise(stains, 0.45, 0.80)), RAW_STAINED * 0.6, 0.5 * veins)
    return Coat(colour * (0.80 + 0.30 * cloudy(spots.at, 0.010, 75))[:, None], 0.62, 0, 0.0016 * stains - 0.0008 * veins)


def quiver(wearer: Wearer) -> Made:
    """A quiver of boiled hide with a rim of iron, slung across the back on a strap, half its arrows gone."""
    mouth, way = mouth_of(wearer)
    foot = mouth + LONG * way

    def dented(points: np.ndarray) -> np.ndarray:
        return 0.005 * (cloudy(points, 0.06, 71) - 0.5) + 0.003 * creased(points, 0.03, 7)

    body = limb([mouth, mouth + 0.5 * LONG * way, foot], [WIDE, WIDE * 0.93, WIDE * 0.78], BONES, "raw", grain=way)
    shell = body.but(distance=lambda points: body.distance(points) - dented(points))
    rim = hoop(mouth + 0.010 * way, way, (WIDE + 0.002, WIDE + 0.002), 0.0075, 0.020, BONES, "iron")
    bands = [hoop(mouth + at * way, way, (wide, wide), 0.0060, 0.017, BONES, "strap") for at, wide in ((0.42 * LONG, WIDE * 0.95), (0.93 * LONG, WIDE * 0.83))]
    hole = ball(mouth - 0.012 * way, (WIDE * 0.86, WIDE * 0.86, WIDE * 0.86), BONES, "hollow", cut=True, lined=True)
    rivet = ball(mouth + 0.42 * LONG * way + (0, WIDE, 0), 0.0070, BONES, "brass")
    return Made([Piece(Clay([shell, rim, *bands, rivet, hole]), "plain", 0.0042, 300), *tails(mouth, way), Piece(Clay([slung(wearer, mouth, foot)]), "plain", 0.0040, 150, unseen=lambda points: wearer.skin.distance(points) < 0.010)], {**grim.PAINTS, "raw": raw_hide, "shaft": ash, "feather": feather(lambda at: OUT - (mouth - at) @ way)}, side=512)


def slung(wearer: Wearer, mouth: np.ndarray, foot: np.ndarray) -> Form:
    """Its strap, round the body from over the shoulder to under the other arm."""
    build = wearer.build
    high = np.array((-0.62 * build.at("upperarm_l")[0], 0.0, build.at("upperarm_l")[2] + 0.03))
    low = np.array((float(foot[0]) + 0.05, 0.0, float(foot[2]) + 0.09))
    along = unit(low - high)
    across = np.array((-along[2], 0.0, along[0]), np.float32)

    def band(points: np.ndarray) -> np.ndarray:
        """More than 0 beside the strap, and out where the arms hang."""
        return np.maximum(np.abs((points - high) @ across) - 0.0145, off_clothes(wearer, points) - 0.05)

    reach = float(build.at("upperarm_l")[0])
    return wearer.over(STRAP_OVER, "strap", (-reach - 0.04, -0.29, float(low[2]) - 0.14), (reach + 0.04, 0.26, float(high[2]) + 0.10), ends=band)
