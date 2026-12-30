"""A dressed figure's pieces, read from the wardrobe as the editor puts them together: which meshes show, taken as stout
as asked, each with its pictures and the colour it is dyed in, all on the bones of the figure's body. A piece made for pixel
art alone has no model there: of such a one this knows no more than that it is worn, and how it is dyed."""
import io
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from glb import Glb
from moves import MOVES_IN
from skeleton import Skeleton
from stumps import Stump

STOUT = "stout"
"""The body's shape that makes it stout."""
STUMP = "stump"
"""What a piece of the wardrobe says it stands in for (`Stump` there)."""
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
class Injury:
    """What a lasting injury adds to a figure once it has it, which is not to be seen until then."""

    id: str
    layers: list[Layer]
    stump: Stump | None
    """What of the figure goes when it is there, if it stands in for a limb."""


@dataclass
class Outfit:
    """What a figure's models are made from, as the wardrobe reads it: its body's skeleton, and its layers from the skin outward."""

    body: Glb
    skeleton: Skeleton
    layers: list[Layer]
    stout: float
    """How stout the body is made, 0 to 1."""
    fleshless: bool
    """Whether its body is all bones."""
    build: str
    """Which of the wardrobe's bodies it is, by the folder its pieces are in: `woman`, `man` and so on."""
    clips: Path
    """The file of the moves that the body shares with all that wear it."""
    injuries: list[Injury]


def outfit_of(record: dict, public: Path) -> Outfit:
    """What the content editor says a figure is put together from (`game/admin/lootingHell/wardrobe/outfit.ts`), read from the game's files."""
    at = lambda url: public / url.lstrip("/")
    body = Glb(at(record["model"]))
    hidden = set(record["hide"])
    shapes = record["shapes"]
    outfit = Outfit(body, Skeleton.of(body), [], shapes.get(STOUT, 0), record["fleshless"], at(record["model"]).parent.name, at(record["model"]).parent / clips_named_by(body), [])
    outfit.layers += layers_of(at(record["model"]).stem, body, record["tints"], hidden, shapes, outfit.skeleton.names)
    for each in record["worn"]:
        path = at(each["model"])
        outfit.layers += layers_of(path.stem, Glb(path), each["tints"], hidden, shapes, outfit.skeleton.names) if path.exists() else known_by_name(path.stem, each["tints"])
    for each in record["injuries"]:
        glb = Glb(at(each["model"]))
        stump = said_of(glb, STUMP)
        outfit.injuries.append(Injury(each["id"], layers_of(at(each["model"]).stem, glb, each["tints"], hidden, shapes, outfit.skeleton.names), Stump(**stump) if stump else None))
    return outfit


def clips_named_by(body: Glb) -> str:
    return said_of(body, MOVES_IN)


def said_of(glb: Glb, key: str) -> Any:
    """What a model says of itself under this name, beside its bones; None where it says nothing."""
    return next((node["extras"][key] for node in glb.json["nodes"] if key in node.get("extras", {})), None)


def known_by_name(piece: str, dyes: dict[str, str]) -> list[Layer]:
    """A piece made for pixel art alone: its dyes, by the meshes they would colour, with nothing of its shape."""
    none, no_triangles = np.empty((0, 3)), np.empty((0, 3), int)
    return [Layer(piece, mesh, none, none, np.empty((0, 2)), np.empty((0, 4), int), np.empty((0, 4)), no_triangles, {}, dye) for mesh, dye in (dyes or {"": None}).items()]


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
