"""A creature as one model for ordinary 3D: its clay as one mesh with one set of pictures, on its bones, with the moves a
battle plays; the rest are in a file beside it."""
from collections.abc import Callable
from pathlib import Path

import bpy
import numpy as np
from figure import Figure, corners_of, modelled, points_of, shares_of, values_of
from glb import GlbWriter
from outfit import COLOUR, GLOW, NORMAL, SURFACE
from PIL import Image
from skeleton import Skeleton
from weights import MOST_BONES
from whole import KEYS_A_SECOND, MESH, Drawn, mesh_fields, painted_with, write_figure

from rig import UPRIGHT, Stance, for_blender, naming_moves

SHARES = {COLOUR: 1.0, NORMAL: 0.75, SURFACE: 0.5, GLOW: 0.5}
"""How large each picture is kept beside the one the creature is painted in: a bump or a shine needs fewer points than a colour."""


def write_smooth(shapes: Callable[[Skeleton], Figure], stance: Stance, path: Path) -> int:
    """Writes the model and gives its triangles."""
    bpy.ops.wm.read_homefile(use_empty=True)
    drawn_on = stance.drawn_on or stance
    skeleton, drawn = stance.skeleton(), drawn_on.skeleton()
    figure = shapes(drawn)
    objects, pictures = modelled(figure, figure.size)
    bones = for_blender(drawn)
    parts = [corners(made, shares_of(piece, points_of(made.data), bones), skeleton.names) for made, piece in zip(objects, figure.pieces)]
    points, normals, uvs, joints, weights = (np.concatenate(values) for values in zip(*(part[:5] for part in parts)))
    starts = np.cumsum([0, *(len(part[0]) for part in parts)])
    triangles = np.concatenate([part[5] + start for part, start in zip(parts, starts)])
    writer = GlbWriter()
    fields = mesh_fields(writer, points * (stance.size / drawn_on.size), normals, uvs, joints, weights)
    write_figure(writer, naming_moves(skeleton, path), {MESH: Drawn(fields, triangles)}, [painted_with(writer, {kind: photo(pictures[kind], share) for kind, share in SHARES.items() if kind in pictures})])
    writer.json["animations"] = stance.write_clips(stance.played, skeleton, writer, KEYS_A_SECOND)
    writer.write(path)
    stance.write_more(skeleton, path, KEYS_A_SECOND)
    return len(triangles)


def corners(made: bpy.types.Object, shares: tuple[list[str], np.ndarray], names: list[str]) -> tuple[np.ndarray, ...]:
    """A mesh's points, one for each way and place in the pictures it is seen with, with their bones, and its triangles by them."""
    mesh = made.data
    found = corners_of(mesh)
    owners = values_of(mesh.loops, "vertex_index", len(mesh.loops), np.int32)
    rows = np.c_[owners, found.uv.reshape(-1, 2).round(5), found.normal.reshape(-1, 3).round(2)]
    _, first, numbers = np.unique(rows, axis=0, return_index=True, return_inverse=True)
    own, amounts = shares
    strongest = np.argsort(-amounts, axis=1)[:, :MOST_BONES]
    weights = np.take_along_axis(amounts, strongest, 1)
    places = np.array([names.index(name) for name in own])[strongest]
    held = owners[first]
    uvs = found.uv.reshape(-1, 2)[first]
    return (
        found.at.reshape(-1, 3)[first] @ UPRIGHT,
        found.normal.reshape(-1, 3)[first] @ UPRIGHT,
        # Pictures count their rows from the top.
        np.c_[uvs[:, 0], 1 - uvs[:, 1]],
        places[held],
        (weights / weights.sum(1, keepdims=True))[held],
        numbers.reshape(-1, 3),
    )


def photo(picture: np.ndarray, share: float) -> np.ndarray:
    whole = Image.fromarray(np.rint(np.clip(picture[::-1], 0, 1) * 255).astype(np.uint8))
    side = round(len(picture) * share)
    return np.array(whole if side == len(picture) else whole.resize((side, side), Image.Resampling.LANCZOS))
