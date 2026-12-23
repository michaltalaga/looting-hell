"""A giant worm rearing out of the ground: pale rings of flesh under dark horny plates, four jaws like petals round a throat ringed with teeth, and the earth it threw up."""
import numpy as np

from figure import Figure, Piece
from forms import Clay, Form, ball, limb, shaped
from horns import horns_clay, horns_mesh
from noise import blotches, cloudy, pebbles
from paint import Coat, Spots, mix, rgb, rise

FLESH, FLESH_PALE, FLESH_DEEP = rgb("#c9785a"), rgb("#e6b48c"), rgb("#8c3f3c")
PLATE, PLATE_EDGE, PLATE_DARK = rgb("#6a5468"), rgb("#a48a94"), rgb("#352838")
GUM, THROAT = rgb("#a83540"), rgb("#3a0d14")
IVORY, IVORY_ROOT = rgb("#eadfc0"), rgb("#8a6a48")
SOIL, SOIL_DRY, SOIL_WET, STONE = rgb("#5f4430"), rgb("#8a6a4a"), rgb("#33231a"), rgb("#77706a")

FOOT = -1.2
# The pit it comes out of has a floor, over the ring and hex the battle marks on the ground under a fighter.
PIT_FLOOR = 0.06
RING = 0.33
"""How long each of its rings is, a bone to each."""
RINGS = tuple(f"seg_{number:02}" for number in range(11))
MOUTH = 2.42
"""How high its lip is as it stands straight."""
WAIST = np.array([[-1.25, 0.004], [-1.1, 0.07], [-0.8, 0.150], [-0.4, 0.205], [0.0, 0.240], [0.5, 0.275], [1.1, 0.295], [1.7, 0.290], [2.1, 0.285], [2.3, 0.310], [2.45, 0.330], [2.6, 0.330]])
"""How thick it is between its rings, by height."""
CORNERS = [(1, 1), (-1, 1), (-1, -1), (1, -1)]


def ring_share(z: np.ndarray) -> np.ndarray:
    """How far along its own ring each height is, from 0 to 1."""
    return np.mod((z - FOOT) / RING, 1)


def backward(points: np.ndarray) -> np.ndarray:
    """1 on its back, 0 on its belly, and between along its sides, where the plates end raggedly."""
    round_share = points[:, 1] / np.maximum(np.hypot(points[:, 0], points[:, 1]), 1e-4)
    return rise(round_share + 0.12 * (blotches(points, 0.09, 4) - 0.5), 0.02, 0.22)


def thickness(points: np.ndarray) -> np.ndarray:
    along = ring_share(points[:, 2])
    waist = np.interp(points[:, 2], WAIST[:, 0], WAIST[:, 1])
    bulge = 0.046 * np.sqrt(np.clip(1 - (2 * along - 1) ** 2, 0, 1)) + 0.006 * np.cos(along * 6 * np.pi)
    # Each plate rises towards its upper edge, which overhangs the ring above.
    plate = 0.026 + 0.040 * along * rise(1 - along, 0.0, 0.10)
    return waist + (bulge + plate * backward(points)) * rise(points[:, 2], FOOT, FOOT + 0.6)


def body() -> Form:
    def distance(points: np.ndarray) -> np.ndarray:
        across = np.hypot(points[:, 0], points[:, 1]) - thickness(points)
        return np.maximum.reduce([across * 0.85, points[:, 2] - MOUTH - 0.03, FOOT - points[:, 2]])

    return Form(distance, np.array([-0.45, -0.45, FOOT - 0.05]), np.array([0.45, 0.45, MOUTH + 0.05]), RINGS, "hide")


def mouth() -> list[Form]:
    around = [(0.285 * np.cos(turn), 0.285 * np.sin(turn), MOUTH + 0.01) for turn in np.linspace(0, 2 * np.pi, 17)]
    lip = shaped(limb(around, [0.066] * 17, "seg_10", "gum", rounds=1, melt=0.05), lambda points: 0.012 * np.cos(12 * np.arctan2(points[:, 1], points[:, 0])), 0.02)
    throat = limb([(0, 0, 2.70), (0, 0, 2.42), (0, 0, 2.1), (0, 0, 1.7)], [0.262, 0.232, 0.185, 0.05], ("seg_08", "seg_09", "seg_10"), "throat", cut=True, melt=0.03)
    return [lip, shaped(throat, lambda points: 0.012 * np.cos(points[:, 2] * 52), 0.02)]


def jaw_line(corner: tuple[int, int]) -> np.ndarray:
    """The middle line of one of the four jaws, from its root in the lip to its tip."""
    way = np.array([*corner, 0]) / np.sqrt(2)
    return np.array([way * out + (0, 0, up) for out, up in ((0.285, 2.33), (0.385, 2.52), (0.390, 2.72), (0.255, 2.90))])


def jaws() -> list[Form]:
    found = []
    for number, corner in enumerate(CORNERS, 1):
        across = np.array([-corner[1], corner[0], 0]) / np.sqrt(2)
        petal = limb(jaw_line(corner), [(0.125, 0.075), (0.150, 0.070), (0.105, 0.055), (0.030, 0.026)], f"mandible_{number}", "jaw", wide=across, melt=0.045)
        inward = -np.array([*corner, 0]) / np.sqrt(2)
        hollow = limb(jaw_line(corner)[1:3] + inward * 0.062 + (0, 0, -0.01), [(0.095, 0.034), (0.065, 0.026)], f"mandible_{number}", "gum", wide=across, melt=0.03, cut=True)
        found += [shaped(petal, lambda points: 0.007 * np.cos(points[:, 2] * 62) * rise(points[:, 2], 2.40, 2.50), 0.01), hollow]
    return found


def hide(spots: Spots) -> Coat:
    at, along, back = spots.at, ring_share(spots.at[:, 2]), backward(spots.at)
    near, which = pebbles(at * [1, 1, 1.6], 0.032, 2)
    veins = np.abs(cloudy(at, 0.13, 7) - 0.5)
    flesh = mix(FLESH, FLESH_PALE, rise(along, 0.15, 0.5) * rise(along, 0.95, 0.6) * (0.55 + 0.6 * cloudy(at, 0.1, 3)))
    flesh = mix(flesh, FLESH_DEEP, np.maximum(rise(np.minimum(along, 1 - along), 0.13, 0.02), 0.55 * rise(veins, 0.035, 0.005)))
    wrinkles = 0.5 + 0.5 * np.cos(along * 2 * np.pi * 7 + 5 * blotches(at, 0.12, 9))
    scutes = mix(PLATE, PLATE_DARK, rise(along, 0.55, 0.05) * 0.8 + 0.3 * (which - 0.5))
    scutes = mix(scutes, PLATE_EDGE, rise(along, 0.80, 0.93) * (0.4 + 0.6 * cloudy(at, 0.05, 5)))
    colour = mix(flesh * (0.86 + 0.14 * wrinkles + 0.14 * (which - 0.5))[:, None], scutes * (0.75 + 0.35 * rise(near, 0, 0.35))[:, None], back)
    # Soil still clings to it where it comes out of the ground.
    colour = mix(colour, SOIL, rise(0.42 - at[:, 2] + 0.5 * (cloudy(at, 0.12, 13) - 0.5), 0.0, 0.25) * 0.8)
    return Coat(colour, 0.38 + 0.22 * back, 0, (1 - back) * 0.0022 * wrinkles + back * 0.0055 * rise(near, 0, 0.3))


def jaw(spots: Spots) -> Coat:
    way = np.sign(spots.at[:, :2]) / np.sqrt(2)
    outside = rise((spots.out[:, :2] * way).sum(-1) + 0.3 * (blotches(spots.at, 0.06, 6) - 0.5), -0.25, 0.10)
    near, which = pebbles(spots.at, 0.030, 5)
    scutes = mix(PLATE, PLATE_DARK, 0.45 * which + 0.5 * rise(spots.at[:, 2], 2.62, 2.42)) * (0.78 + 0.32 * rise(near, 0, 0.35))[:, None]
    inner = gum(spots)
    return Coat(mix(inner.colour, scutes, outside), 0.3 + 0.28 * outside, 0, outside * 0.005 * rise(near, 0, 0.3) + (1 - outside) * inner.relief)


def gum(spots: Spots) -> Coat:
    lumps = cloudy(spots.at, 0.035, 6)
    veins = rise(np.abs(cloudy(spots.at, 0.09, 16) - 0.5), 0.03, 0.0)
    colour = mix(GUM, FLESH, rise(lumps, 0.45, 0.8) * 0.75)
    return Coat(mix(colour, THROAT, 0.55 * veins), 0.24, 0, 0.005 * lumps)


def throat(spots: Spots) -> Coat:
    z = spots.at[:, 2]
    colour = mix(GUM * 0.75, THROAT, rise(z, 2.45, 2.12))
    ridges = 0.5 + 0.5 * np.cos(z * 52)
    return Coat(colour * (0.6 + 0.5 * ridges)[:, None], 0.25)


def spike(spots: Spots) -> Coat:
    """Horn, darker towards the root: its root lies nearer the body's middle than its tip."""
    out = np.hypot(spots.at[:, 0], spots.at[:, 1])
    colour = mix(IVORY_ROOT, IVORY, rise(out, 0.36, 0.45))
    return Coat(colour * (0.85 + 0.25 * cloudy(spots.at, 0.03))[:, None], 0.42)


def tooth(spots: Spots) -> Coat:
    return Coat(IVORY * (0.82 + 0.25 * blotches(spots.at, 0.03))[:, None], 0.3)


def soil(spots: Spots) -> Coat:
    at = spots.at
    out = np.hypot(at[:, 0], at[:, 1])
    near, which = pebbles(at + 0.03 * cloudy(at, 0.08, 9)[:, None], 0.055, 3)
    colour = mix(SOIL, SOIL_DRY, rise(cloudy(at, 0.16, 5), 0.4, 0.75))
    colour = mix(colour, SOIL_WET, np.maximum(rise(out, 0.46, 0.34), 0.7 * rise(cloudy(at, 0.09, 8), 0.55, 0.75)))
    colour = mix(colour, STONE, rise(which, 0.90, 0.93) * rise(near, 0.05, 0.3))
    colour = colour * (1 - 0.65 * rise(out, 0.34, 0.27))[:, None]
    return Coat(colour * (0.80 + 0.22 * rise(near, 0, 0.5) + 0.2 * (cloudy(at, 0.03, 12) - 0.5))[:, None], 0.95, 0, 0.006 * rise(near, 0, 0.6) + 0.020 * cloudy(at, 0.06, 2))


def stone(spots: Spots) -> Coat:
    return Coat(mix(STONE, SOIL_DRY, cloudy(spots.at, 0.07, 3)) * (0.75 + 0.4 * blotches(spots.at, 0.02))[:, None], 0.85, 0, 0.004 * cloudy(spots.at, 0.03))


def mound() -> list[Form]:
    """A ring of thrown-up earth, steep inside down to the pit's floor, sloping away outside, with clods and stones round it."""
    outline = np.array([[0.26, PIT_FLOOR], [0.33, 0.12], [0.42, 0.185], [0.55, 0.13], [0.72, 0.055], [0.86, 0.004], [0.95, -0.20]])

    def distance(points: np.ndarray) -> np.ndarray:
        turn = np.arctan2(points[:, 1], points[:, 0])
        out = np.hypot(points[:, 0], points[:, 1]) * (1 + 0.05 * np.sin(3 * turn + 1) + 0.04 * np.sin(5 * turn))
        height = np.interp(out, outline[:, 0], outline[:, 1]) + (0.09 * (cloudy(points * [1, 1, 0], 0.17, 6) - 0.5) + 0.03 * np.sin(4 * turn + 2)) * rise(out, 0.95, 0.6) * rise(out, 0.27, 0.40)
        return np.maximum((points[:, 2] - height) * 0.7, -0.075 - points[:, 2])

    ring = Form(distance, np.array([-1, -1, -0.08]), np.array([1, 1, 0.28]), ("mound",), "soil")
    lumps = []
    for number, (out, turn, size) in enumerate([(0.78, 0.3, 0.075), (0.90, 1.2, 0.05), (0.66, 2.1, 0.085), (0.88, 2.9, 0.06), (0.74, 3.8, 0.07), (0.92, 4.5, 0.045), (0.70, 5.2, 0.09), (0.86, 5.9, 0.05)]):
        middle = (out * np.cos(turn), out * np.sin(turn), 0.01 + 0.25 * size)
        lump = ball(middle, (size, size * 0.8, size * 0.65), "mound", "stone" if number % 2 else "soil", melt=0.0 if number % 2 else 0.02)
        lumps.append(shaped(lump, lambda points, number=number: 0.030 * (blotches(points, 0.055, 20 + number) - 0.5), 0.02))
    return [ring, *lumps]


def teeth() -> Piece:
    """Rings of teeth down the throat, leaning in, and a row up the edges of each jaw to the great tooth at its tip."""
    lines, thick, bones = [], [], []
    for count, out, up, long, bone in ((16, 0.262, 2.455, 0.135, "seg_10"), (14, 0.215, 2.30, 0.115, "seg_10"), (11, 0.180, 2.13, 0.10, "seg_10")):
        for number in range(count):
            turn = 2 * np.pi * (number + 0.5 * (count % 2)) / count
            way = np.array([np.cos(turn), np.sin(turn), 0])
            size = long * (0.8 + 0.4 * (number * 7 % 5) / 4)
            root = way * out + (0, 0, up)
            lines.append([root, root - way * size * 0.55 + (0, 0, size * 0.50), root - way * size * 0.95 + (0, 0, size * 0.55)])
            thick.append(size * 0.17)
            bones.append(bone)
    for number, corner in enumerate(CORNERS, 1):
        inward = -np.array([*corner, 0]) / np.sqrt(2)
        across = np.array([-corner[1], corner[0], 0]) / np.sqrt(2)
        line = jaw_line(corner)
        lines.append([line[3] - inward * 0.02 - (0, 0, 0.03), line[3] + inward * 0.05 + (0, 0, 0.05), line[3] + inward * 0.145 + (0, 0, 0.045)])
        thick.append(0.030)
        bones.append(f"mandible_{number}")
        for share, wide in ((0.15, 0.118), (0.50, 0.104), (0.85, 0.080)):
            middle = line[1] * (1 - share) + line[2] * share + inward * 0.035
            for side in (1, -1):
                root = middle + across * side * wide
                lines.append([root, root + inward * 0.05 - across * side * 0.004, root + inward * 0.098 - across * side * 0.03])
                thick.append(0.0155)
                bones.append(f"mandible_{number}")
    return Piece(horns_clay(lines, thick, bones, "tooth"), "Worm_Body", ready=horns_mesh(lines, thick, sides=5, rings=2))


def spikes() -> Piece:
    """A crest of spikes down the middle of its back, one to a plate, with a smaller one to each side."""
    lines, thick, bones = [], [], []
    for number in range(3, 10):
        up = FOOT + RING * (number + 0.72)
        for lean, long in ((0.0, 0.225), (0.62, 0.135), (-0.62, 0.135)):
            way = np.array([np.sin(lean), np.cos(lean), 0])
            root = way * (np.interp(up, WAIST[:, 0], WAIST[:, 1]) + 0.055) + (0, 0, up - 0.02)
            size = long * (0.8 + 0.035 * number)
            lines.append([root, root + way * size * 0.55 + (0, 0, size * 0.10), root + way * size * 0.92 + (0, 0, size * 0.45)])
            thick.append(size * 0.21)
            bones.append(RINGS[number])
    return Piece(horns_clay(lines, thick, bones, "spike"), "Worm_Body", ready=horns_mesh(lines, thick, sides=6, rings=2))


def attention(points: np.ndarray) -> np.ndarray:
    """Most on the mouth, little on what stays underground."""
    return 0.35 + 0.65 * rise(points[:, 2], -0.35, -0.05) + 0.55 * rise(points[:, 2], 2.0, 2.35)


def figure() -> Figure:
    paints = {"hide": hide, "gum": gum, "throat": throat, "jaw": jaw, "tooth": tooth, "spike": spike, "soil": soil, "stone": stone}
    pieces = [
        Piece(Clay([body(), *jaws(), *mouth()]), "Worm_Body", 0.012, 4700),
        teeth(),
        spikes(),
        Piece(Clay(mound()), "Mound", 0.016, 1200),
    ]
    return Figure(pieces, paints, attention=attention, size=2.0)
