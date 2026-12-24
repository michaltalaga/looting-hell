"""Kitchen things in hand, for pixel art: larger than life, of a few flat faces, with a bright edge where they cut. They lie
as the wardrobe's do, along the socket's second axis with the grip at its middle, so that the same fit holds them."""
from pathlib import Path

import numpy as np
import stand  # noqa: F401  (puts the pipeline's folders on the path)
from glb import GlbWriter
from sheet import linear

STEEL, EDGE, IRON, WOOD, GRIP, BLOOD = "#7c7f86", "#e4e6e8", "#4b4a50", "#a5743e", "#5a3a22", "#8f0f0d"
RUST, DARK_IRON = "#8a4a2a", "#565459"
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


def edgewise(*parts: Part) -> list[Part]:
    return [(colour, points @ ACROSS.T, triangles) for colour, points, triangles in parts]


TOOLS = {"cleaver": cleaver, "knife": knife, "mallet": mallet, "ladle": ladle, "frying-pan": frying_pan, "notched-sword": notched_sword}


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
