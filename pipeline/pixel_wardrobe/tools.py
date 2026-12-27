"""What things held in the hand are made of for pixel art: larger than life, of flat faces in plain colours. They lie as the wardrobe's do,
along the socket's second axis with the grip at its middle, so that the same fit holds them."""
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from glb import GlbWriter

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


WORN, DRIED, GRAIN, PATINA, SOOT, BROTH = "#9a9ca1", "#5c0d10", "#7a5029", "#6f6a35", "#262328", "#7a5a2c"
PROUD = 0.002
"""How far what lies on a thing stands out of it, in metres."""


def rivets(colour: str, wide: float, *places: tuple[float, float], half: float) -> list[Part]:
    """Rivets driven through a flat thing, each place given ahead and along the grip."""
    return [round_thing(colour, (0, along, ahead), "x", [(-half, wide), (half, wide)], 6) for ahead, along in places]


def drops(colour: str, half: float, *each: tuple[float, float, float, float]) -> list[Part]:
    """Blood that has run along a blade towards the grip: where each drop began, ahead and along, how far it came, and how wide it is."""
    return [plate(colour, [(ahead - wide, along), (ahead - 0.6 * wide, along - far), (ahead, along - far - wide), (ahead + 0.6 * wide, along - far), (ahead + wide, along)], half) for ahead, along, far, wide in each]


def staves(colour: str, middle: tuple[float, float, float], radius: float, *each: tuple[float, float, float]) -> list[Part]:
    """Lines of grain along a round thing that lies across the grip, each at this turn round it, in degrees, from here to there."""
    found = []
    for turn, start, end in each:
        way, aside = np.array([np.cos(np.radians(turn)), np.sin(np.radians(turn)), 0]), np.array([-np.sin(np.radians(turn)), np.cos(np.radians(turn)), 0])
        corners = [np.array(middle) + way * (radius + rise) + aside * 0.006 * side + np.array([0, 0, far]) for rise in (-0.012, PROUD) for side, far in ((-1, start), (1, start), (1, end), (-1, end))]
        found.append((colour, np.array(corners), np.array([(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), *(face for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)) for face in ((a, b, b + 4), (a, b + 4, a + 4)))])))
    return found


def edgewise(*parts: Part) -> list[Part]:
    return [(colour, points @ ACROSS.T, triangles) for colour, points, triangles in parts]


def write_tool(made: list[Part] | Tool, path: Path) -> None:
    """Each piece that moves by itself is one mesh, or the game would draw, and bend, every colour of it apart; its colours are the points of one small picture."""
    tool = made if isinstance(made, Tool) else Tool(made)
    pieces = {"plain": ((0, 0, 0), tool.whole), **tool.hinged}
    colours = sorted({colour for _, parts in pieces.values() for colour, _, _ in parts})
    writer = GlbWriter()
    nodes, meshes = [], []
    for name, (hinge, parts) in pieces.items():
        corners = np.concatenate([points[triangles] for _, points, triangles in parts]) - np.array(hinge)
        normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
        spots = np.concatenate([np.full(3 * len(triangles), (colours.index(colour) + 0.5) / len(colours)) for colour, _, triangles in parts])
        # Flat faces: only corners of one side in one colour are shared.
        each, order = np.unique(np.c_[corners.reshape(-1, 3), np.repeat(normals, 3, 0), spots].round(5), axis=0, return_inverse=True)
        fields = {"POSITION": writer.add(each[:, :3].astype(np.float32), bounds=True), "NORMAL": writer.add(each[:, 3:6].astype(np.float32)), "TEXCOORD_0": writer.add(np.round(np.c_[each[:, 6], np.full(len(each), 0.5)] * 65535).astype(np.uint16), normalised=True)}
        nodes.append({"name": name, "mesh": len(meshes)} | ({"translation": list(hinge)} if any(hinge) else {}))
        meshes.append({"name": name, "primitives": [{"attributes": fields, "indices": writer.add(order.reshape(-1).astype(np.uint16)), "material": 0}]})
    paint = {"name": "paint", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}}
    picture = np.array([[[int(colour[at : at + 2], 16) for at in (1, 3, 5)] for colour in colours]], np.uint8)
    writer.json |= {"scene": 0, "scenes": [{"nodes": [*range(len(nodes))]}], "nodes": nodes, "meshes": meshes, "materials": [paint], "textures": [{"source": writer.add_picture(picture), "sampler": 0}], "samplers": [{"magFilter": 9728, "minFilter": 9728}]}
    writer.write(path)
