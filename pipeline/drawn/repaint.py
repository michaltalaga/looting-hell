"""Writes a figure's model again with one picture of its colours in place of all its own, that takes no light: the light is in the drawing."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

from glb import CHUNK_HEADER, HEADER, Glb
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
        views.append(view | {"byteOffset": _aligned(binary)})
        binary += model.binary[start : start + view["byteLength"]]
    drawing = io.BytesIO()
    Image.fromarray(sheet).save(drawing, "JPEG", quality=QUALITY, subsampling=0)
    views.append({"buffer": 0, "byteOffset": _aligned(binary), "byteLength": len(drawing.getvalue())})
    binary += drawing.getvalue()
    _aligned(binary)
    changed = {
        "nodes": [node | {"extras": node.get("extras", {}) | {MOVES_IN: further_moves[node["name"]]}} if node["name"] in further_moves else node for node in model.json["nodes"]],
        "bufferViews": views,
        "accessors": [accessor | {"bufferView": moved[accessor["bufferView"]]} for accessor in model.json["accessors"]],
        "images": [{"bufferView": len(views) - 1, "mimeType": "image/jpeg"}],
        "textures": [{"source": 0}],
        "materials": [MATERIAL],
        "extensionsUsed": [UNLIT],
        "buffers": [{"byteLength": len(binary)}],
    }
    text = json.dumps(model.json | changed, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = HEADER + 2 * CHUNK_HEADER + len(text) + len(binary)
    path.write_bytes(b"glTF" + struct.pack("<II", 2, total) + struct.pack("<I", len(text)) + b"JSON" + text + struct.pack("<I", len(binary)) + b"BIN\0" + bytes(binary))


def further_moves_of(model: Glb) -> dict[str, str]:
    return {node["name"]: node["extras"][MOVES_IN] for node in model.json["nodes"] if MOVES_IN in node.get("extras", {})}


def _aligned(binary: bytearray) -> int:
    """Where the next bytes begin: glTF asks for whole fours."""
    binary += bytes(-len(binary) % 4)
    return len(binary)
