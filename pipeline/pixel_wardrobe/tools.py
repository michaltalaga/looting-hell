"""Kitchen things and weapons in hand, for pixel art: larger than life, of a few flat faces, with a bright edge where they cut. They lie
as the wardrobe's do, along the socket's second axis with the grip at its middle, so that the same fit holds them."""
from pathlib import Path

import numpy as np
import stand  # noqa: F401  (puts the pipeline's folders on the path)
from glb import GlbWriter
from sheet import linear

STEEL, EDGE, IRON, WOOD, GRIP, BLOOD = "#7c7f86", "#e4e6e8", "#4b4a50", "#a5743e", "#5a3a22", "#8f0f0d"
RUST, DARK_IRON, POLE, EARTH = "#8a4a2a", "#565459", "#7d5630", "#4a3a2b"
BRASS, SHINE, BLACK = "#c79a3e", "#f0d27a", "#170a09"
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


def edgewise(*parts: Part) -> list[Part]:
    return [(colour, points @ ACROSS.T, triangles) for colour, points, triangles in parts]


TOOLS = {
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
}


def write_tool(parts: list[Part], path: Path) -> None:
    writer = GlbWriter()
    primitives, materials = [], []
    for number, (colour, points, triangles) in enumerate(parts):
        corners = points[triangles]
        normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
        fields = {"POSITION": writer.add(corners.reshape(-1, 3).astype(np.float32), bounds=True), "NORMAL": writer.add(np.repeat(normals, 3, 0).astype(np.float32))}
        primitives.append({"attributes": fields, "indices": writer.add(np.arange(3 * len(triangles)).astype(np.uint16)), "material": number})
        shade = linear(np.array([int(colour[at : at + 2], 16) for at in (1, 3, 5)], np.uint8))
        materials.append({"name": f"paint-{number}", "doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": [*np.round(shade, 4).tolist(), 1], "metallicFactor": 0}})
    writer.json |= {"scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"name": "plain", "mesh": 0}], "meshes": [{"name": "plain", "primitives": primitives}], "materials": materials}
    writer.write(path)
