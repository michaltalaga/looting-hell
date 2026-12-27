"""Writes a figure's model again with one picture of its colours in place of all its own, that takes no light: the light is in the drawing."""
import io
from pathlib import Path

import numpy as np
from PIL import Image

from glb import Glb, fill, write_glb
from moves import MOVES_IN

QUALITY = 90
UNLIT = "KHR_materials_unlit"
MATERIAL = {"name": "drawing", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 1}, "extensions": {UNLIT: {}}}


def write_repainted(model: Glb, sheet: np.ndarray, further_moves: dict[str, str], path: Path) -> None:
    """`further_moves` says where the moves are that no battle plays, by the bone that names the file (`further_moves_of`)."""
    pictures = {image["bufferView"] for image in model.json["images"]}
    binary, views, moved = bytearray(), [], {}
    for index, view in enumerate(model.json["bufferViews"]):
        if index in pictures:
            continue
        start = view.get("byteOffset", 0)
        moved[index] = len(views)
        views.append(view | {"byteOffset": fill(binary)})
        binary += model.binary[start : start + view["byteLength"]]
    drawing = io.BytesIO()
    Image.fromarray(sheet).save(drawing, "JPEG", quality=QUALITY, subsampling=0)
    views.append({"buffer": 0, "byteOffset": fill(binary), "byteLength": len(drawing.getvalue())})
    binary += drawing.getvalue()
    changed = {
        "nodes": [node | {"extras": node.get("extras", {}) | {MOVES_IN: further_moves[node["name"]]}} if node["name"] in further_moves else node for node in model.json["nodes"]],
        "bufferViews": views,
        "accessors": [accessor | {"bufferView": moved[accessor["bufferView"]]} for accessor in model.json["accessors"]],
        "images": [{"bufferView": len(views) - 1, "mimeType": "image/jpeg"}],
        "textures": [{"source": 0}],
        "materials": [MATERIAL],
        "extensionsUsed": [UNLIT],
        "buffers": [{"byteLength": fill(binary)}],
    }
    write_glb(path, model.json | changed, binary)


def further_moves_of(model: Glb) -> dict[str, str]:
    return {node["name"]: node["extras"][MOVES_IN] for node in model.json["nodes"] if MOVES_IN in node.get("extras", {})}
