"""What shoots with a string, and what it shoots, made about the grip as weapons are. A bow reaches up and down from it, its string
at the first axis' side; a crossbow points upward from it, its top where a gun's barrel is. An arrow and a bolt point upward from
their tails.

What bends and what is pulled are meshes of their own, which the game turns about their hinges (`bowstring.ts`): two limbs, each
about its root, and the two halves of the string, each about the tip it is tied to."""
from collections.abc import Callable, Sequence

import grim
import numpy as np
from figure import Piece
from forms import Clay, Vector, ball, hoop, limb, slab, unit
from kitchen import GRIP, black_iron
from model import Made
from noise import strands
from paint import Coat, Paint, Spots, mix, rgb
from tools import as_it_is, ground

UPPER, LOWER = "upper", "lower"
Mesh = tuple[np.ndarray, np.ndarray]
"""Points and triangles."""
FEATHER, FEATHER_DARK = rgb("#d8cfbf"), rgb("#7d3a2c")

BOW_ROOT, BOW_TIP, BOW_NOCK = (0, 0, 0.075), (0.160, 0, 0.700), (0.160, 0, 0)
"""Where a bow's upper limb leaves the grip, where the string is tied to it, and where the string's middle is at rest."""
ARROW, BOLT = 0.76, 0.33
"""How long they are, in metres."""
SHAFT, FEATHER_LONG = 0.0055, 0.120
"""Half an arrow's thickness, and how long its feathers are, in metres."""
PROD_ROOT, PROD_TIP, PROD_NOCK = (0.030, 0.020, 0.400), (0.330, 0.030, 0.345), (0, 0.040, 0.300)
"""The same places of a crossbow, whose limbs reach to its sides."""


def feather(up_shaft: Callable[[np.ndarray], np.ndarray] = lambda at: at[:, 2]) -> Paint:
    """Goose feathers, half of each dipped in blood: `up_shaft` says how far up its arrow each place is, in metres."""

    def paint(spots: Spots) -> Coat:
        barbs = strands(spots.at, spots.grain, 0.0018, 0.020, 101)
        dipped = np.sin(up_shaft(spots.at) * 2 * np.pi / 0.075) < -0.25
        return Coat(mix(FEATHER, FEATHER_DARK, 0.85 * dipped) * (0.62 + 0.5 * barbs)[:, None], 0.95, 0, 0.0008 * barbs)

    return paint


def ash(spots: Spots) -> Coat:
    """An arrow's shaft of pale ash, that shows against dark ground."""
    grain = strands(spots.at, spots.grain, 0.0016, 0.050, 103)
    return Coat(mix(rgb("#cdb283"), rgb("#8f6f45"), grain), 0.7, 0, 0.0003 * grain)


def gut(spots: Spots) -> Coat:
    """A string of twisted gut, waxed."""
    twist = 0.5 + 0.5 * np.sin((spots.at[:, 2] + spots.at[:, 0]) * 2 * np.pi / 0.010)
    return Coat(mix(rgb("#cdbd98"), rgb("#8a7450"), twist), 0.7, 0, 0.0004 * twist)


def lathe(line: Sequence[Vector], radii: Sequence[float], sides: int) -> Mesh:
    """A rod through these points, as thick at each as said, closed at both ends."""
    points = np.array(line, np.float32)
    way = unit(points[-1] - points[0])
    side = unit(np.cross(way, (0.31, 0.95, 0.07)))
    out = np.cross(way, side)
    turns = np.arange(sides) * 2 * np.pi / sides
    ring = np.cos(turns)[:, None] * side + np.sin(turns)[:, None] * out
    rings = np.concatenate([point + radius * ring for point, radius in zip(points, radii)])
    faces = [face for at in range(len(points) - 1) for each in range(sides) for face in quad(at * sides + each, at * sides + (each + 1) % sides, (at + 1) * sides + (each + 1) % sides, (at + 1) * sides + each)]
    last = (len(points) - 1) * sides
    faces += [face for each in range(1, sides - 1) for face in ((0, each + 1, each), (last, last + each, last + each + 1))]
    return rings, np.array(faces)


def quad(one: int, two: int, three: int, four: int) -> tuple[tuple[int, int, int], tuple[int, int, int]]:
    return (one, two, three), (one, three, four)


def blade_of(points: Sequence[Vector], thick: Vector) -> Mesh:
    """A flat thing with these corners in turn, this far to each side."""
    outline, half = np.array(points, np.float32), np.array(thick, np.float32)
    count = len(outline)
    fan = [(0, step, step + 1) for step in range(1, count - 1)]
    rim = [face for step in range(count) for face in quad(step + count, (step + 1) % count + count, (step + 1) % count, step)]
    return np.concatenate([outline + half, outline - half]), np.array([*fan, *((three + count, two + count, one + count) for one, two, three in fan), *rim])


def outward(points: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """The faces of a closed thing, all turned out."""
    corners = points[faces]
    return faces if np.einsum("ij,ij->i", corners[:, 0], np.cross(corners[:, 1], corners[:, 2])).sum() > 0 else faces[:, ::-1]


def piece_of(mesh: Mesh, name: str, paint: str) -> Piece:
    points, faces = mesh
    made = as_it_is(points, outward(points, faces), paint, (0, 0, 1))
    return Piece(made.clay, name, ready=made.ready)


def missile(long: float, shaft: float, head: tuple[float, float], vane: tuple[float, float], vanes: Sequence[float]) -> Made:
    """A shaft with an iron head this long and this wide to each side, and vanes this long and this high, one at each of these turns round it, in degrees."""
    head_long, head_wide = head
    neck = long - head_long
    pieces = [
        piece_of(lathe([(0, 0, 0), (0, 0, neck + 0.010)], [shaft, shaft * 0.9], 5), "plain", "shaft"),
        piece_of(blade_of([(shaft, 0, neck - 0.012), (head_wide, 0, neck), (0, 0, long), (-head_wide, 0, neck), (-shaft, 0, neck - 0.012)], (0, shaft * 0.75, 0)), "plain", "steel"),
    ]
    vane_long, vane_high = vane
    for turn in np.radians(vanes):
        out, across = np.array((np.cos(turn), np.sin(turn), 0)), np.array((-np.sin(turn), np.cos(turn), 0))
        up = np.array((0, 0, 1.0))
        corners = [out * shaft * 0.6 + up * 0.022, out * vane_high + up * 0.012, out * vane_high + up * (0.012 + vane_long * 0.55), out * shaft * 0.6 + up * (0.022 + vane_long)]
        pieces.append(piece_of(blade_of(corners, 0.0012 * across), "plain", "feather"))
    steel = grim.bloodied(ground(black_iron, lambda points: np.minimum(head_wide - np.abs(points[:, 0]), long - points[:, 2]) * 0.8), (0, 0, long - 0.02), (0.02, 0.02, 0.05))
    return Made(pieces, {**grim.PAINTS, "shaft": ash, "steel": steel, "feather": feather()}, side=128)


def arrow() -> Made:
    """A war arrow with a broad iron head."""
    return missile(ARROW, SHAFT, (0.075, 0.020), (FEATHER_LONG, 0.027), (90, 210, 330))


def bolt() -> Made:
    """A short, thick bolt with a square head and two vanes."""
    return missile(BOLT, 0.0075, (0.052, 0.013), (0.085, 0.024), (0, 180))


def mirrored(at: Vector, axis: int) -> Vector:
    return tuple(-value if index == axis else value for index, value in enumerate(at))


def strung(root: Vector, tip: Vector, nock: Vector, axis: int, thick: float) -> tuple[list[Piece], dict[str, Vector]]:
    """Both halves of a string between the tips of two limbs that mirror one another along this axis, and where all four are hinged."""
    ends = {UPPER: tip, LOWER: mirrored(tip, axis)}
    halves = [piece_of(lathe([end, nock], [thick, thick], 4), f"string-{side}", "gut") for side, end in ends.items()]
    return halves, {f"limb-{UPPER}": root, f"limb-{LOWER}": mirrored(root, axis), **{f"string-{side}": end for side, end in ends.items()}}


def bow() -> Made:
    """A war bow of black yew as tall as a child, its tips of bone, cracked once and bound with sinew."""

    def half(up: int) -> Clay:
        spine = [(0.0, 0, 0.060), (0.004, 0, 0.170), (0.022, 0, 0.330), (0.068, 0, 0.510), (0.148, 0, 0.690)]
        line = [(x, y, up * z) for x, y, z in spine]
        thick = [(0.0185, 0.0150), (0.0210, 0.0140), (0.0195, 0.0125), (0.0160, 0.0105), (0.0110, 0.0085)]
        grain = np.array((0.15, 0, 1), np.float32)
        forms = [
            limb(line, thick, GRIP, "timber", wide=(0, 1, 0), grain=grain),
            limb([(0.140, 0, up * 0.672), (0.158, 0, up * 0.703), (0.164, 0, up * 0.735), (0.150, 0, up * 0.762)], [0.0110, 0.0105, 0.0080, 0.0040], GRIP, "bone", melt=0.004),
        ]
        # Bound where it once cracked: the upper limb higher up than the lower one.
        low, high = (0.300, 0.385) if up > 0 else (0.190, 0.235)
        at = lambda z: (float(np.interp(z, [point[2] for point in spine], [point[0] for point in spine])), 0, up * z)
        forms.append(limb([at(low), at((low + high) / 2), at(high)], [(0.0225, 0.0165)] * 3, GRIP, "rope", wide=(0, 1, 0), grain=np.array((0.2, 0.95, 0.2), np.float32)))
        return Clay(forms)

    grip = Clay([
        limb([(0, 0, -0.105), (0, 0, 0), (0, 0, 0.105)], [(0.0185, 0.0150)] * 3, GRIP, "timber", wide=(0, 1, 0)),
        limb([(0, 0, -0.062), (0, 0, 0), (0, 0, 0.062)], [(0.0195, 0.0175), (0.0205, 0.0185), (0.0195, 0.0175)], GRIP, "strap", wide=(0, 1, 0)),
    ])
    halves, hinges = strung(BOW_ROOT, BOW_TIP, BOW_NOCK, 2, 0.0040)
    pieces = [Piece(grip, "plain", 0.0040, 110), Piece(half(1), f"limb-{UPPER}", 0.0040, 170), Piece(half(-1), f"limb-{LOWER}", 0.0040, 170), *halves]
    return Made(pieces, {**grim.PAINTS, "gut": gut}, side=512, hinges=hinges)


def crossbow() -> Made:
    """A soldier's crossbow: a steel bow lashed to a wooden stock, a stirrup before it to hold it down by the foot."""
    top = 0.030
    stock = Clay([
        limb([(0, -0.030, -0.320), (0, -0.018, -0.200), (0, -0.004, -0.060), (0, 0.004, 0.080), (0, 0.006, 0.250), (0, 0.008, 0.430)], [(0.0210, 0.0480), (0.0200, 0.0360), (0.0180, 0.0230), (0.0210, 0.0260), (0.0200, 0.0220), (0.0190, 0.0200)], GRIP, "timber"),
        slab((0, top - 0.004, 0.235), (0.0110, 0.0060, 0.110), GRIP, "bone", rounding=0.003),
        ball((0, top - 0.002, 0.120), (0.0130, 0.0150, 0.0150), GRIP, "bone"),
        # The lever that lets the string go, along under the hand.
        limb([(0, -0.022, 0.110), (0, -0.046, 0.070), (0, -0.052, -0.040), (0, -0.062, -0.150)], [0.0060, 0.0060, 0.0055, 0.0065], GRIP, "iron"),
        limb([(-0.044, 0.018, 0.400), (0, 0.020, 0.404), (0.044, 0.018, 0.400)], [(0.0190, 0.0110)] * 3, GRIP, "iron", wide=(0, 1, 0)),
        # What lashes the bow to the stock, crosswise.
        limb([(-0.026, -0.016, 0.360), (0, 0.036, 0.400), (0.026, -0.016, 0.440)], [0.0085] * 3, GRIP, "rope", grain=np.array((0.5, 0.5, 0.7), np.float32)),
        limb([(0.026, -0.016, 0.360), (0, 0.036, 0.402), (-0.026, -0.016, 0.440)], [0.0085] * 3, GRIP, "rope", grain=np.array((0.5, 0.5, 0.7), np.float32)),
        hoop((0, 0.008, 0.482), (0, 1, 0), (0.043, 0.050), 0.0110, 0.0110, GRIP, "iron", (0, 0, 1)),
    ])

    def half(side: int) -> Clay:
        line = [(0.025, 0.020, 0.403), (0.130, 0.022, 0.402), (0.240, 0.026, 0.380), (0.325, 0.030, 0.348), (0.348, 0.030, 0.356)]
        return Clay([limb([(side * x, y, z) for x, y, z in line], [(0.0180, 0.0095), (0.0185, 0.0090), (0.0155, 0.0080), (0.0110, 0.0070), (0.0085, 0.0060)], GRIP, "steel", wide=(0, 1, 0))])

    halves, hinges = strung(PROD_ROOT, PROD_TIP, PROD_NOCK, 0, 0.0036)
    pieces = [Piece(stock, "plain", 0.0040, 460), Piece(half(1), f"limb-{UPPER}", 0.0040, 70), Piece(half(-1), f"limb-{LOWER}", 0.0040, 70), *halves]
    steel = ground(black_iron, lambda points: 0.030 - np.abs(points[:, 1] - 0.022))
    return Made(pieces, {**grim.PAINTS, "gut": gut, "steel": steel, "iron": black_iron}, side=512, hinges=hinges)
