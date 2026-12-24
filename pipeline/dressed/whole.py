"""A dressed figure as one model for ordinary 3D: one mesh with one sheet of pictures, on the body's bones, with the
moves a battle plays. So it is drawn in one go, where its pieces would take ten."""
from pathlib import Path

import numpy as np

from glb import Glb, GlbWriter
from moves import HELD, TRAVELLING, on_the_spot, write_clip
from outfit import COLOUR, GLOW, NORMAL, SURFACE, Outfit
from sheet import laid_out, sheet_of
from skeleton import Skeleton

MESH = "fighter"
QUALITY = {COLOUR: 88, NORMAL: 86, SURFACE: 80, GLOW: 85}
KEYS_A_SECOND = 30
"""Keys a second kept of each clip: as many as the battle shows."""
SHARES = 65535
BYTE_SHARES = 255


def write_whole(outfit: Outfit, library: Glb, clips: dict[str, str], path: Path) -> int:
    """Writes the model and gives its triangles."""
    cells = laid_out(outfit.layers)
    writer = GlbWriter()
    starts = np.cumsum([0, *(len(layer.points) for layer in outfit.layers)])
    triangles = np.concatenate([layer.triangles + start for layer, start in zip(outfit.layers, starts)])
    fields = mesh_fields(
        writer,
        np.concatenate([layer.points for layer in outfit.layers]),
        np.concatenate([layer.normals for layer in outfit.layers]),
        np.concatenate([cell.uvs(layer) for cell, layer in zip(cells, outfit.layers)]),
        np.concatenate([layer.joints for layer in outfit.layers]),
        np.concatenate([layer.weights for layer in outfit.layers]),
    )
    sheets = {kind: sheet for kind in (COLOUR, NORMAL, SURFACE, GLOW) if (sheet := sheet_of(cells, kind)) is not None}
    write_figure(writer, outfit.skeleton, fields, triangles, painted_with(writer, sheets))
    writer.json["animations"] = clips_of(writer, outfit.skeleton.nodes, library, clips, KEYS_A_SECOND)
    writer.write(path)
    return len(triangles)


def painted_with(writer: GlbWriter, sheets: dict[str, np.ndarray]) -> dict:
    """A material that shows these pictures."""
    writer.json["textures"] = [{"source": writer.add_photo(sheet, QUALITY[kind])} for kind, sheet in sheets.items()]
    at = {kind: {"index": place} for place, kind in enumerate(sheets)}
    return {
        "name": "paint",
        "doubleSided": True,
        "normalTexture": at[NORMAL],
        "occlusionTexture": at[SURFACE],
        "pbrMetallicRoughness": {"baseColorTexture": at[COLOUR], "metallicRoughnessTexture": at[SURFACE]},
        **({"emissiveTexture": at[GLOW], "emissiveFactor": [1, 1, 1]} if GLOW in at else {}),
    }


def mesh_fields(writer: GlbWriter, points: np.ndarray, normals: np.ndarray, uvs: np.ndarray, joints: np.ndarray, weights: np.ndarray) -> dict:
    """The mesh's points as glTF keeps them, in as few bytes as show no difference."""
    shares = np.rint(weights * BYTE_SHARES).astype(int)
    # What rounding lost or added goes to the strongest bone: shares that don't add up to one move a point.
    shares[np.arange(len(shares)), shares.argmax(1)] += BYTE_SHARES - shares.sum(1)
    return {
        "POSITION": writer.add(points.astype(np.float32), bounds=True),
        "NORMAL": writer.add(normals.astype(np.float32)),
        "TEXCOORD_0": writer.add(np.rint(np.clip(uvs, 0, 1) * SHARES).astype(np.uint16), normalised=True),
        "JOINTS_0": writer.add((joints * (shares > 0)).astype(np.uint8)),
        "WEIGHTS_0": writer.add(shares.astype(np.uint8), normalised=True),
    }


def write_figure(writer: GlbWriter, skeleton: Skeleton, fields: dict, triangles: np.ndarray, material: dict) -> None:
    """Puts the mesh and its skeleton in the model."""
    writer.json |= {
        "scene": 0,
        "scenes": [{"nodes": [skeleton.root, len(skeleton.nodes)]}],
        "nodes": [*skeleton.nodes, {"name": MESH, "mesh": 0, "skin": 0}],
        "meshes": [{"name": MESH, "primitives": [{"attributes": fields, "indices": writer.add(triangles.reshape(-1).astype(np.uint16)), "material": 0}]}],
        "skins": [{"joints": skeleton.joints, "inverseBindMatrices": writer.add(skeleton.binds())}],
        "materials": [material],
    }


def clips_of(writer: GlbWriter, nodes: list[dict], library: Glb, clips: dict[str, str], keys_a_second: int) -> list[dict]:
    """The library's clips asked for, by the names a battle plays them by, each kept on the spot unless it is meant to
    travel."""
    written = []
    for name, clip in clips.items():
        keys = in_own_hands(library.clip(clip), nodes, library.json["nodes"])
        written.append(write_clip(writer, name, keys if name in TRAVELLING else on_the_spot(keys, nodes), nodes, None, keys_a_second))
    return written


def in_own_hands(keys: dict, nodes: list[dict], library_nodes: list[dict]) -> dict:
    """The clip with what is held as much further out as these hands are larger than the library's body has them."""
    rest, own = ({node["name"]: np.array(node.get("translation", (0, 0, 0))) for node in each} for each in (library_nodes, nodes))
    return {(bone, path): (times, values + own[bone] - rest[bone]) if path == "translation" and bone.startswith(HELD) else (times, values) for (bone, path), (times, values) in keys.items()}
