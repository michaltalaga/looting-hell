"""A dressed figure's pieces, read from the wardrobe as the editor puts them together: which meshes show, taken as stout
as asked, each with its pictures and the colour it is dyed in, all on the bones of the figure's body."""
import io
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import Glb
from moves import MOVES_IN
from skeleton import Skeleton

STOUT = "stout"
"""The body's shape that makes it stout."""
FLESHLESS = "skeleton"
"""The body that is all bones."""
COLOUR, NORMAL, SURFACE, GLOW = "colour", "normal", "surface", "glow"


@dataclass
class Layer:
    """One mesh of a piece: its points in the figure's own space, and what it is painted with."""

    piece: str
    mesh: str
    points: np.ndarray
    normals: np.ndarray
    uvs: np.ndarray
    joints: np.ndarray
    """Bones by their place among the body's."""
    weights: np.ndarray
    triangles: np.ndarray
    pictures: dict[str, np.ndarray]
    dye: str | None
    """What its colours are multiplied by, in linear light, as #rrggbb."""


@dataclass
class Outfit:
    """A figure's record as the wardrobe reads it, with its body's skeleton and its layers from the skin outward."""

    id: str
    name: str
    body: Glb
    skeleton: Skeleton
    layers: list[Layer]
    held: list[dict]
    stout: float
    """How stout the body is made, 0 to 1."""
    fleshless: bool
    """Whether its body is all bones."""
    clips: Path
    """The file of the moves that the body shares with all that wear it."""


def outfit_of(record: dict, public: Path) -> Outfit:
    """The figure that a record of `game/tools/figures/outfits.ts` describes."""
    at = lambda url: public / url.lstrip("/")
    body = Glb(at(record["model"]))
    hidden = set(record.get("hide", []))
    shapes = record.get("shapes", {})
    worn = [(at(record["model"]), body, record.get("tints", {}))]
    worn += [(at(each["model"]), Glb(at(each["model"])), each.get("tints", {})) for each in record.get("worn", [])]
    outfit = Outfit(record["id"], record["name"], body, Skeleton.of(body), [], record.get("attached", []), shapes.get(STOUT, 0), is_fleshless(record), at(record["model"]).parent / clips_named_by(body))
    for path, glb, tints in worn:
        outfit.layers += layers_of(path.stem, glb, tints, hidden, shapes, outfit.skeleton.names)
    return outfit


def is_fleshless(record: dict) -> bool:
    return Path(record["model"]).parent.name == FLESHLESS


def clips_named_by(body: Glb) -> str:
    return next(node["extras"][MOVES_IN] for node in body.json["nodes"] if MOVES_IN in node.get("extras", {}))


def layers_of(piece: str, glb: Glb, dyes: dict, hidden: set[str], shapes: dict, bones: list[str]) -> list[Layer]:
    names = glb.names()
    places = np.array([bones.index(names[node]) for node in glb.json["skins"][0]["joints"]])
    pictures: dict[int, np.ndarray] = {}
    found = []
    for node in glb.json["nodes"]:
        if "mesh" not in node or node["name"] in hidden:
            continue
        mesh = glb.json["meshes"][node["mesh"]]
        for part in mesh["primitives"]:
            points, normals = (glb.array(part["attributes"][name]).astype(np.float64) for name in ("POSITION", "NORMAL"))
            for shape, target in zip(mesh.get("extras", {}).get("targetNames", []), part.get("targets", [])):
                points += glb.array(target["POSITION"]) * shapes.get(shape, 0)
            weights = glb.array(part["attributes"]["WEIGHTS_0"]).astype(np.float64)
            found.append(
                Layer(
                    piece,
                    node["name"],
                    points,
                    normals / np.linalg.norm(normals, axis=1, keepdims=True),
                    glb.array(part["attributes"]["TEXCOORD_0"]).astype(np.float64),
                    places[glb.array(part["attributes"]["JOINTS_0"]).astype(int)],
                    weights / weights.sum(1, keepdims=True),
                    glb.array(part["indices"]).reshape(-1, 3).astype(int),
                    pictures_of(glb, glb.json["materials"][part["material"]], pictures),
                    dyes.get(node["name"]) or None,
                )
            )
    return found


def pictures_of(glb: Glb, material: dict, read: dict[int, np.ndarray]) -> dict[str, np.ndarray]:
    """A material's pictures by what they say; one read already is shared, not copied, so that who packs them sees it is the same."""
    surface = material["pbrMetallicRoughness"]
    named = {COLOUR: surface.get("baseColorTexture"), NORMAL: material.get("normalTexture"), SURFACE: surface.get("metallicRoughnessTexture"), GLOW: material.get("emissiveTexture")}
    shown = {}
    for kind, texture in named.items():
        if texture:
            image = glb.json["textures"][texture["index"]]["source"]
            if image not in read:
                read[image] = picture_at(glb, image)
            shown[kind] = read[image]
    return shown


def picture_at(glb: Glb, image: int) -> np.ndarray:
    view = glb.json["bufferViews"][glb.json["images"][image]["bufferView"]]
    start = view.get("byteOffset", 0)
    return np.array(Image.open(io.BytesIO(glb.binary[start : start + view["byteLength"]])).convert("RGB"))
