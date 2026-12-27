"""Kitchen things and weapons in hand, for pixel art: larger than life, of a few flat faces, with a bright edge where they cut. They lie
as the wardrobe's do, along the socket's second axis with the grip at its middle, so that the same fit holds them."""
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import stand  # noqa: F401  (puts the pipeline's folders on the path)
from glb import GlbWriter
from sheet import linear

STEEL, EDGE, IRON, WOOD, GRIP, BLOOD = "#7c7f86", "#e4e6e8", "#4b4a50", "#a5743e", "#5a3a22", "#8f0f0d"
RUST, DARK_IRON, POLE, EARTH = "#8a4a2a", "#565459", "#7d5630", "#4a3a2b"
BRASS, SHINE, BLACK = "#c79a3e", "#f0d27a", "#170a09"
GUT, FEATHER, BONE = "#efe4c4", "#e8e0d2", "#d9cba6"
Part = tuple[str, np.ndarray, np.ndarray]
"""A colour, points, and triangles."""
ACROSS = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)
"""Turns a thing whose edge is ahead to a blade's place in the hand, its edge to the side."""


def plate(colour: str, outline: list[tuple[float, float]], half: float, off: float = 0.0) -> Part:
    """A flat thing cut out along its outline, each corner given ahead and along the grip, and this thick to each side."""
    ahead, along = np.array(outline).T
    count = len(outline)
    points = np.concatenate([np.c_[np.full(count, off + side * half), along, ahead] for side in (-1, 1)])
    fan = np.array([(0, step, step + 1) for step in range(1, count - 1)])
    rim = np.array([each for step in range(count) for each in ((step, (step + 1) % count, step + count), ((step + 1) % count, (step + 1) % count + count, step + count))])
    return colour, points, np.concatenate([fan, fan[:, ::-1] + count, rim])


def round_thing(colour: str, middle: tuple[float, float, float], axis: str, rings: list[tuple[float, float]], sides: int = 8) -> Part:
    """A thing turned on a lathe: its rings, each how far along the axis from the middle and how wide."""
    turn = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    along, one, other = {"x": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "y": ((0, 1, 0), (0, 0, 1), (1, 0, 0)), "z": ((0, 0, 1), (1, 0, 0), (0, 1, 0))}[axis]
    points = [np.array(middle) + far * np.array(along) + wide * (np.cos(turn)[:, None] * one + np.sin(turn)[:, None] * other) for far, wide in rings]
    ends = [np.array(middle)[None] + far * np.array(along) for far, _ in (rings[0], rings[-1])]
    faces = []
    for ring in range(len(rings) - 1):
        for side in range(sides):
            here, beside = ring * sides + side, ring * sides + (side + 1) % sides
            faces += [(here, beside, here + sides), (beside, beside + sides, here + sides)]
    first, last, count = len(rings) * sides, len(rings) * sides + 1, (len(rings) - 1) * sides
    faces += [each for side in range(sides) for each in ((first, (side + 1) % sides, side), (last, count + side, count + (side + 1) % sides))]
    return colour, np.concatenate([*points, *ends]), np.array(faces)


def strip(colour: str, line: Sequence[tuple[float, float]], wide: Sequence[float], half: float) -> list[Part]:
    """A flat band along a line, its points given as a plate's are, this wide at each of them and this thick to each side."""
    points, across = np.array(line, float), np.array(wide) / 2
    ways = np.gradient(points, axis=0)
    out = np.stack([ways[:, 1], -ways[:, 0]], -1) / np.linalg.norm(ways, axis=-1, keepdims=True) * across[:, None]
    return [plate(colour, [tuple(corner) for corner in (points[at] - out[at], points[at] + out[at], points[at + 1] + out[at + 1], points[at + 1] - out[at + 1])], half) for at in range(len(points) - 1)]


@dataclass(frozen=True)
class Tool:
    """A thing held: what of it is one rigid whole, and what the game turns by itself, each named and with the point it is hinged at, as the wardrobe's `bows.py` has them."""

    whole: list[Part]
    hinged: dict[str, tuple[tuple[float, float, float], list[Part]]] = field(default_factory=dict)


def cleaver() -> list[Part]:
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.12, 0.026), (0.08, 0.026)], 6),
        plate(STEEL, [(-0.03, 0.07), (0.13, 0.07), (0.13, 0.37), (-0.03, 0.37)], 0.017),
        plate(EDGE, [(0.13, 0.06), (0.175, 0.055), (0.175, 0.385), (0.13, 0.38)], 0.014),
        plate(BLOOD, [(0.03, 0.375), (0.176, 0.386), (0.176, 0.24), (0.11, 0.27)], 0.019),
    ]


def knife() -> list[Part]:
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.11, 0.024), (0.07, 0.024)], 6),
        plate(EDGE, [(-0.03, 0.07), (0.05, 0.07), (0.045, 0.27), (-0.02, 0.40), (-0.03, 0.40)], 0.016),
        plate(BLOOD, [(-0.032, 0.30), (0.046, 0.26), (0.02, 0.33), (-0.018, 0.405), (-0.032, 0.405)], 0.018),
    ]


def mallet() -> list[Part]:
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.14, 0.026), (0.45, 0.026)], 6),
        round_thing(WOOD, (0, 0.52, 0), "z", [(-0.13, 0.10), (0.13, 0.10)]),
        round_thing(IRON, (0, 0.52, 0), "z", [(-0.185, 0.112), (-0.12, 0.112)]),
        round_thing(IRON, (0, 0.52, 0), "z", [(0.12, 0.112), (0.185, 0.112)]),
    ]


def hammer() -> list[Part]:
    """A smith's: a black iron head with a bright face, narrower behind."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.14, 0.024), (0.40, 0.024)], 6),
        plate(DARK_IRON, [(-0.105, 0.335), (-0.105, 0.365), (-0.03, 0.40), (0.075, 0.405), (0.075, 0.295), (-0.03, 0.30)], 0.046),
        plate(EDGE, [(0.075, 0.29), (0.100, 0.29), (0.100, 0.41), (0.075, 0.41)], 0.050),
    ]


def ladle() -> list[Part]:
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.15, 0.025), (0.10, 0.025)], 6),
        round_thing(STEEL, (0, 0, 0), "y", [(0.10, 0.018), (0.47, 0.018)], 6),
        round_thing(STEEL, (0.05, 0.53, 0), "x", [(-0.09, 0.05), (-0.03, 0.10), (0.02, 0.11)]),
        round_thing(BLOOD, (0.05, 0.53, 0), "x", [(0.018, 0.085), (0.026, 0.085)]),
    ]


def frying_pan() -> list[Part]:
    return [
        round_thing(IRON, (0, 0, 0), "y", [(-0.15, 0.026), (0.28, 0.022)], 6),
        round_thing(IRON, (0, 0.44, 0), "x", [(-0.03, 0.15), (0.035, 0.18)], 12),
        round_thing(STEEL, (0, 0.44, 0), "x", [(0.034, 0.145), (0.040, 0.145)], 12),
        plate(BLOOD, [(-0.08, 0.40), (0.02, 0.35), (0.09, 0.42), (0.05, 0.50), (-0.05, 0.53)], 0.004, 0.040),
    ]


def notched_sword() -> list[Part]:
    """Rusted, its edges bitten, its point broken off."""
    return edgewise(
        round_thing(GRIP, (0, 0, 0), "y", [(-0.12, 0.026), (0.08, 0.026)], 6),
        plate(DARK_IRON, [(-0.13, 0.070), (0.13, 0.085), (0.13, 0.130), (-0.13, 0.115)], 0.026),
        plate(EDGE, [(-0.052, 0.12), (0.052, 0.12), (0.052, 0.36), (0.020, 0.40), (0.050, 0.45), (0.046, 0.80), (-0.030, 0.92), (-0.046, 0.62), (-0.018, 0.58), (-0.050, 0.53)], 0.014),
        plate(RUST, [(-0.030, 0.12), (0.030, 0.12), (0.022, 0.36), (0.012, 0.42), (-0.010, 0.55), (-0.028, 0.45)], 0.018),
        plate(BLOOD, [(-0.044, 0.66), (0.048, 0.60), (0.047, 0.80), (-0.029, 0.93)], 0.018),
    )


def two_handed_sword() -> list[Part]:
    """As long as its bearer: a straight guard, a broad pale blade with a dark groove."""
    return edgewise(
        round_thing(GRIP, (0, 0, 0), "y", [(-0.20, 0.026), (0.05, 0.026)], 6),
        round_thing(BRASS, (0, -0.23, 0), "y", [(-0.045, 0.030), (0.0, 0.046), (0.045, 0.030)], 6),
        plate(DARK_IRON, [(-0.23, 0.045), (0.23, 0.045), (0.23, 0.100), (-0.23, 0.100)], 0.028),
        plate(EDGE, [(-0.058, 0.09), (0.058, 0.09), (0.050, 1.14), (0.0, 1.33), (-0.050, 1.14)], 0.014),
        plate(DARK_IRON, [(-0.018, 0.12), (0.018, 0.12), (0.014, 0.85), (-0.014, 0.85)], 0.018),
        plate(BLOOD, [(-0.052, 1.10), (0.053, 1.02), (0.051, 1.15), (0.0, 1.335), (-0.051, 1.15)], 0.017),
    )


def halberd() -> list[Part]:
    """A long pole with a great axe blade ahead, a hook behind and a spike on top."""
    return [
        round_thing(POLE, (0, 0, 0), "y", [(-0.75, 0.024), (1.18, 0.024)], 6),
        plate(DARK_IRON, [(-0.045, 0.92), (0.045, 0.92), (0.045, 1.22), (-0.045, 1.22)], 0.034),
        plate(STEEL, [(0.03, 0.99), (0.20, 0.88), (0.20, 1.26), (0.03, 1.15)], 0.016),
        plate(EDGE, [(0.20, 0.87), (0.27, 0.95), (0.27, 1.19), (0.20, 1.27)], 0.014),
        plate(EDGE, [(-0.03, 1.13), (-0.03, 1.03), (-0.13, 1.02), (-0.20, 0.94)], 0.015),
        plate(EDGE, [(-0.034, 1.20), (0.034, 1.20), (0.0, 1.56)], 0.018),
        plate(BLOOD, [(0.14, 0.915), (0.20, 0.865), (0.272, 0.95), (0.272, 1.06), (0.16, 1.00)], 0.019),
    ]


def arquebus() -> list[Part]:
    """A long black barrel on a stock of warm wood, brass where the lock is."""
    return [
        plate(WOOD, [(-0.055, -0.32), (0.025, -0.32), (0.025, 0.05), (0.012, 0.74), (-0.034, 0.74), (-0.040, 0.10), (-0.020, -0.02)], 0.026),
        round_thing(DARK_IRON, (0, 0, -0.042), "y", [(0.06, 0.026), (1.02, 0.024)], 6),
        round_thing(IRON, (0, 0, -0.042), "y", [(1.00, 0.034), (1.08, 0.034)], 6),
        plate(BRASS, [(-0.050, 0.08), (0.016, 0.08), (0.016, 0.21), (-0.050, 0.21)], 0.034),
        plate(BRASS, [(-0.040, 0.60), (0.018, 0.60), (0.018, 0.65), (-0.040, 0.65)], 0.032),
    ]


def handbell() -> list[Part]:
    """A brass bell as large as a head, mouth outward, its rim bright."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.09, 0.026), (0.07, 0.026)], 6),
        round_thing(BRASS, (0, 0, 0), "y", [(0.06, 0.034), (0.09, 0.062), (0.17, 0.078), (0.23, 0.112)], 10),
        round_thing(SHINE, (0, 0, 0), "y", [(0.205, 0.108), (0.245, 0.122)], 10),
        round_thing(BLACK, (0, 0, 0), "y", [(0.240, 0.092), (0.248, 0.092)], 10),
        round_thing(IRON, (0, 0, 0), "y", [(0.240, 0.026), (0.285, 0.030)], 6),
    ]


def spade() -> list[Part]:
    """A gravedigger's: a broad wooden blade shod with bright iron, earth on it, on a pole with a crosspiece."""
    return edgewise(
        round_thing(POLE, (0, 0, 0), "y", [(-0.58, 0.026), (0.42, 0.026)], 6),
        round_thing(POLE, (0, 0.43, 0), "z", [(-0.10, 0.028), (0.10, 0.028)], 6),
        plate(WOOD, [(-0.125, -0.52), (-0.125, -0.74), (0.125, -0.74), (0.125, -0.52)], 0.020),
        plate(EDGE, [(-0.130, -0.72), (-0.130, -0.84), (0.0, -0.92), (0.130, -0.84), (0.130, -0.72)], 0.022),
        plate(EARTH, [(-0.100, -0.66), (-0.070, -0.80), (0.060, -0.83), (0.110, -0.70), (0.020, -0.62)], 0.026),
    )


def bow() -> Tool:
    """A dark bow with tips of bone, bound with rope, its string pale. Its string is at the first axis' side, as every bow's."""
    root, tip, end = (0.0, 0.08), (-0.160, 0.700), (-0.165, 0.790)

    def half(up: int) -> list[Part]:
        flipped = lambda *points: [(ahead, up * along) for ahead, along in points]
        return edgewise(
            *strip(GRIP, flipped((0.0, 0.05), (-0.025, 0.34), (-0.075, 0.53), tip), (0.056, 0.056, 0.050, 0.040), 0.022),
            *strip(BONE, flipped((-0.145, 0.665), end), (0.050, 0.034), 0.024),
            *strip(WOOD, flipped((-0.012, 0.22), (-0.024, 0.33)), (0.066, 0.066), 0.027),
        )

    hinged = {}
    for name, up in (("upper", 1), ("lower", -1)):
        hinged[f"limb-{name}"] = ((0.0, up * root[1], 0.0), half(up))
        hinged[f"string-{name}"] = ((-tip[0], up * tip[1], 0.0), edgewise(*strip(GUT, [(tip[0], up * tip[1]), (tip[0], 0)], (0.013, 0.013), 0.0065)))
    return Tool(edgewise(plate(BLACK, [(-0.030, -0.09), (0.032, -0.09), (0.032, 0.09), (-0.030, 0.09)], 0.026)), hinged)


def shot(long: float, thick: float, head: float, vane: float) -> list[Part]:
    """What flies: a shaft with a bright head this long, and vanes this long, striped so that they are seen from afar."""
    wide = thick * 3.2
    tail = lambda colour, low, high, off: [plate(colour, [(-wide, low), (wide, low), (wide, high), (-wide, high)], 0.005 + off), *edgewise(plate(colour, [(-wide, low), (wide, low), (wide, high), (-wide, high)], 0.005 + off))]
    return [
        round_thing(POLE, (0, 0, 0), "y", [(0, thick), (long - head, thick)], 5),
        plate(EDGE, [(-head * 0.42, long - head), (head * 0.42, long - head), (0.0, long)], thick * 0.9),
        *edgewise(plate(STEEL, [(-head * 0.30, long - head), (head * 0.30, long - head), (0.0, long - 0.01)], thick * 0.8)),
        *tail(FEATHER, 0.02, 0.02 + vane, 0),
        *tail(BLOOD, 0.02 + vane * 0.35, 0.02 + vane * 0.65, 0.001),
    ]


def arrow() -> list[Part]:
    return shot(0.78, 0.011, 0.11, 0.17)


def bolt() -> list[Part]:
    return shot(0.35, 0.014, 0.09, 0.10)


def crossbow() -> Tool:
    """A black steel bow across a stock of warm wood, a stirrup before it."""
    root, tip, nock = (0.03, 0.40, -0.022), (0.33, 0.345, -0.034), (0.0, 0.30, -0.044)

    def across(colour: str, line: Sequence[tuple[float, float]], wide: Sequence[float], half: float, high: float) -> list[Part]:
        """A strip that lies level across the stock, each point given to the side and along."""
        turned = edgewise(*strip(colour, [(-side, along) for side, along in line], wide, half))
        return [(paint, points + np.array([0, 0, high]), triangles) for paint, points, triangles in turned]

    hinged = {}
    for name, side in (("upper", 1), ("lower", -1)):
        limb = across(DARK_IRON, [(side * 0.02, 0.405), (side * 0.17, 0.40), (side * 0.34, 0.342)], (0.050, 0.046, 0.036), 0.020, root[2])
        shine = across(EDGE, [(side * 0.31, 0.362), (side * 0.36, 0.340)], (0.040, 0.034), 0.022, root[2])
        string = across(GUT, [(side * tip[0], tip[1]), (0.0, nock[1])], (0.013, 0.013), 0.0065, nock[2])
        hinged[f"limb-{name}"] = ((side * root[0], *root[1:]), limb + shine)
        hinged[f"string-{name}"] = ((side * tip[0], tip[1], nock[2]), string)
    whole = [
        plate(WOOD, [(-0.032, 0.44), (-0.032, -0.06), (-0.010, -0.33), (0.085, -0.33), (0.045, -0.12), (0.024, 0.02), (0.022, 0.44)][::-1], 0.026),
        plate(BONE, [(-0.042, 0.10), (-0.030, 0.10), (-0.030, 0.35), (-0.042, 0.35)], 0.016),
        plate(BRASS, [(-0.050, 0.095), (0.020, 0.095), (0.020, 0.145), (-0.036, 0.145)], 0.030),
        *strip(DARK_IRON, [(0.030, 0.10), (0.066, 0.02), (0.090, -0.14)], (0.018, 0.018, 0.018), 0.009),
        *across(DARK_IRON, [(-0.055, 0.43), (-0.050, 0.55), (0.050, 0.55), (0.055, 0.43)], (0.024, 0.024, 0.024, 0.024), 0.014, -0.008),
        plate(POLE, [(-0.046, 0.365), (0.034, 0.365), (0.034, 0.435), (-0.046, 0.435)], 0.032),
    ]
    return Tool(whole, hinged)


def edgewise(*parts: Part) -> list[Part]:
    return [(colour, points @ ACROSS.T, triangles) for colour, points, triangles in parts]


TOOLS: dict[str, Callable[[], list[Part] | Tool]] = {
    "cleaver": cleaver,
    "knife": knife,
    "mallet": mallet,
    "hammer": hammer,
    "ladle": ladle,
    "frying-pan": frying_pan,
    "notched-sword": notched_sword,
    "two-handed-sword": two_handed_sword,
    "halberd": halberd,
    "arquebus": arquebus,
    "handbell": handbell,
    "spade": spade,
    "bow": bow,
    "arrow": arrow,
    "crossbow": crossbow,
    "bolt": bolt,
}


def write_tool(made: list[Part] | Tool, path: Path) -> None:
    tool = made if isinstance(made, Tool) else Tool(made)
    writer = GlbWriter()
    nodes, meshes, materials = [], [], []
    for name, (hinge, parts) in {"plain": ((0, 0, 0), tool.whole), **tool.hinged}.items():
        primitives = []
        for colour, points, triangles in parts:
            corners = points[triangles] - np.array(hinge)
            normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
            normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
            fields = {"POSITION": writer.add(corners.reshape(-1, 3).astype(np.float32), bounds=True), "NORMAL": writer.add(np.repeat(normals, 3, 0).astype(np.float32))}
            primitives.append({"attributes": fields, "indices": writer.add(np.arange(3 * len(triangles)).astype(np.uint16)), "material": len(materials)})
            shade = linear(np.array([int(colour[at : at + 2], 16) for at in (1, 3, 5)], np.uint8))
            materials.append({"name": f"paint-{len(materials)}", "doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": [*np.round(shade, 4).tolist(), 1], "metallicFactor": 0}})
        nodes.append({"name": name, "mesh": len(meshes)} | ({"translation": list(hinge)} if any(hinge) else {}))
        meshes.append({"name": name, "primitives": primitives})
    writer.json |= {"scene": 0, "scenes": [{"nodes": [*range(len(nodes))]}], "nodes": nodes, "meshes": meshes, "materials": materials}
    writer.write(path)
