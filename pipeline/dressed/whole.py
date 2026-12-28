"""A dressed figure as one model for ordinary 3D: one mesh with one sheet of pictures, on the body's bones, with the
moves a battle plays. So it is drawn in one go, where its pieces would take ten. What its lasting injuries leave to be seen
are meshes of their own, named after them, which the game shows on a fighter that has them."""
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from glb import Glb, GlbWriter
from moves import ALL_KEYS_A_SECOND, HELD, TRAVELLING, on_the_spot, write_clip
from outfit import COLOUR, GLOW, NORMAL, SURFACE, Injury, Layer, Outfit
from sheet import Cell, laid_out, sheet_of
from skeleton import Skeleton
from stumps import Shortened, shortened

MESH = "fighter"
QUALITY = {COLOUR: 88, NORMAL: 86, SURFACE: 80, GLOW: 85}
KEYS_A_SECOND = ALL_KEYS_A_SECOND
CALM, CALM_KEYS_A_SECOND = "idle", 10
"""What the moves of standing about are called from the start of their names, and how many keys a second are enough for them, as nothing in them is quick."""
SHARES = 65535
BYTE_SHARES = 255


@dataclass(frozen=True)
class Drawn:
    """One mesh of a figure: its points as glTF keeps them, its triangles, and which of the model's materials paints it."""

    fields: dict
    triangles: np.ndarray
    material: int = 0


@dataclass(frozen=True)
class OnBones:
    """A mesh whose points each follow some bones."""

    points: np.ndarray
    normals: np.ndarray
    uvs: np.ndarray
    joints: np.ndarray
    weights: np.ndarray
    triangles: np.ndarray

    def fields(self, writer: GlbWriter, end: Shortened | None = None) -> dict:
        """Its points as glTF keeps them, with those more that it needs where a limb of it ends, if one does."""
        if end is None:
            return mesh_fields(writer, self.points, self.normals, self.uvs, self.joints, self.weights)
        more = lambda values: np.concatenate([values, values[end.copied]])
        return mesh_fields(writer, np.concatenate([self.points, end.places]), more(self.normals), more(self.uvs), more(self.joints), more(self.weights))


def joined(layers: list[Layer], cells: list[Cell]) -> OnBones:
    """The layers as one mesh, each painted from its own place on the sheet."""
    starts = np.cumsum([0, *(len(layer.points) for layer in layers)])
    return OnBones(
        np.concatenate([layer.points for layer in layers]),
        np.concatenate([layer.normals for layer in layers]),
        np.concatenate([cell.uvs(layer) for cell, layer in zip(cells, layers)]),
        np.concatenate([layer.joints for layer in layers]),
        np.concatenate([layer.weights for layer in layers]),
        np.concatenate([layer.triangles + start for layer, start in zip(layers, starts)]),
    )


def write_whole(outfit: Outfit, library: Glb, clips: dict[str, str], path: Path, detail: float = 1.0) -> int:
    """Writes the model, its pictures at this share of their usual size, and gives its triangles, those of one who is hurt not counted."""
    marks = [layer for injury in outfit.injuries for layer in injury.layers]
    cells = laid_out(outfit.layers, marks)
    writer = GlbWriter()
    body = joined(outfit.layers, cells)
    meshes = whole_and_shortened(writer, body, outfit.skeleton, outfit.injuries)
    rest = cells[len(outfit.layers) :]
    for injury in outfit.injuries:
        mark, rest = joined(injury.layers, rest[: len(injury.layers)]), rest[len(injury.layers) :]
        meshes[injury.id] = Drawn(mark.fields(writer), mark.triangles)
    sheets = {kind: sheet for kind in (COLOUR, NORMAL, SURFACE, GLOW) if (sheet := sheet_of(cells, kind, detail)) is not None}
    write_figure(writer, outfit.skeleton, meshes, [painted_with(writer, sheets)])
    writer.json["animations"] = clips_of(writer, outfit.skeleton.nodes, library, clips, KEYS_A_SECOND)
    writer.write(path)
    return len(body.triangles)


def whole_and_shortened(writer: GlbWriter, body: OnBones, skeleton: Skeleton, injuries: Sequence[Injury]) -> dict[str, Drawn]:
    """A figure's own mesh, and, for the injury that takes a limb, the same one without it: both share their points."""
    lost = next(((injury.id, injury.stump) for injury in injuries if injury.stump), None)
    if lost is None:
        return {MESH: Drawn(body.fields(writer), body.triangles)}
    injury, stump = lost
    end = shortened(body.points, body.joints, body.weights, body.triangles, skeleton, stump)
    fields = body.fields(writer, end)
    return {MESH: Drawn(fields, body.triangles), without(injury): Drawn(fields, end.triangles)}


def without(injury: str) -> str:
    """The name of the figure's own mesh as it is with an injury that takes a limb, drawn in place of the whole one (the game knows it by the same: `src/presentation/battle/injuredFigure.ts`)."""
    return f"{MESH}-{injury}"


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


def write_figure(writer: GlbWriter, skeleton: Skeleton, meshes: dict[str, Drawn], materials: list[dict]) -> None:
    """Puts the meshes and their skeleton in the model."""
    first = len(skeleton.nodes)
    writer.json |= {
        "scene": 0,
        "scenes": [{"nodes": [skeleton.root, *range(first, first + len(meshes))]}],
        "nodes": [*skeleton.nodes, *({"name": name, "mesh": place, "skin": 0} for place, name in enumerate(meshes))],
        "meshes": [{"name": name, "primitives": [{"attributes": drawn.fields, "indices": writer.add(drawn.triangles.reshape(-1).astype(np.uint16)), "material": drawn.material}]} for name, drawn in meshes.items()],
        "skins": [{"joints": skeleton.joints, "inverseBindMatrices": writer.add(skeleton.binds())}],
        "materials": materials,
    }


def clips_of(writer: GlbWriter, nodes: list[dict], library: Glb, clips: dict[str, str], keys_a_second: int) -> list[dict]:
    """The library's clips asked for, by the names a battle plays them by, each kept on the spot unless it is meant to
    travel."""
    written = []
    for name, clip in clips.items():
        keys = in_own_hands(library.clip(clip), nodes, library.json["nodes"])
        enough = min(keys_a_second, CALM_KEYS_A_SECOND) if name.startswith(CALM) else keys_a_second
        written.append(write_clip(writer, name, keys if name in TRAVELLING else on_the_spot(keys, nodes), nodes, None, enough))
    return written


def in_own_hands(keys: dict, nodes: list[dict], library_nodes: list[dict]) -> dict:
    """The clip with what is held as much further out as these hands are larger than the library's body has them."""
    rest, own = ({node["name"]: np.array(node.get("translation", (0, 0, 0))) for node in each} for each in (library_nodes, nodes))
    return {(bone, path): (times, values + own[bone] - rest[bone]) if path == "translation" and bone.startswith(HELD) else (times, values) for (bone, path), (times, values) in keys.items()}
