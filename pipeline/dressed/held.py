"""Things held, for pixel art: the battle draws them there in their materials' plain colours alone, so one painted with a
picture gets a copy whose triangles are sorted into a few plain materials, by what the picture shows on each."""
from pathlib import Path

import numpy as np

import oklab
from cut_down import spots_on
from flat_colours import main_colours, read, strengthened
from glb import Glb, GlbWriter
from outfit import COLOUR, pictures_of
from sheet import linear

APART = 0.004
"""How far apart the spots lie at which the picture is read, in metres."""
BRIGHTER = 1.0
"""How far a thing's middle lightness moves to that of the middle grey: all the way, as a blackened blade a few pixels wide is lost before dark clothes."""


def is_painted(glb: Glb) -> bool:
    return any("baseColorTexture" in material["pbrMetallicRoughness"] for material in glb.json["materials"])


def write_plain(glb: Glb, path: Path) -> None:
    """Writes the copy in plain colours of a thing."""
    writer = GlbWriter()
    writer.json |= {key: glb.json[key] for key in ("scene", "scenes", "nodes")} | {"materials": []}
    writer.json["meshes"] = [{**mesh, "primitives": [plain for part in mesh["primitives"] for plain in in_plain_colours(glb, part, writer)]} for mesh in glb.json["meshes"]]
    writer.write(path)


def in_plain_colours(glb: Glb, part: dict, writer: GlbWriter) -> list[dict]:
    """A part of a mesh as one part for each of its few colours."""
    points, normals, uvs = (glb.array(part["attributes"][name]) for name in ("POSITION", "NORMAL", "TEXCOORD_0"))
    triangles = glb.array(part["indices"]).reshape(-1, 3).astype(int)
    fields = {"POSITION": writer.add(points.astype(np.float32), bounds=True), "NORMAL": writer.add(normals.astype(np.float32))}
    kinds, colours = sorted_by_paint(points, uvs, triangles, pictures_of(glb, glb.json["materials"][part["material"]], {})[COLOUR])
    parts = []
    for kind, colour in enumerate(linear(oklab.to_rgb(colours))):
        if (kinds == kind).any():
            own = triangles[kinds == kind].reshape(-1).astype(np.uint16)
            parts.append({"attributes": fields, "indices": writer.add(own), "material": len(writer.json["materials"])})
            writer.json["materials"].append({"name": f"paint-{kind}", "pbrMetallicRoughness": {"baseColorFactor": [*colour.round(4).tolist(), 1], "metallicFactor": 0}})
    return parts


def sorted_by_paint(points: np.ndarray, uvs: np.ndarray, triangles: np.ndarray, picture: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Which of a few colours is the commonest on each triangle, and those colours in Oklab."""
    spots = spots_on(points, triangles, APART)
    kinds, colours = main_colours(oklab.from_rgb(read(picture, spots.of(uvs, triangles)).astype(float)), np.random.default_rng(0))
    votes = np.zeros((len(triangles), len(colours)))
    np.add.at(votes, (spots.triangle, kinds), 1)
    none = np.zeros((len(colours), len(colours)), bool)
    return votes.argmax(1), strengthened(colours, votes.sum(0) / votes.sum(), none, none[0], BRIGHTER)
