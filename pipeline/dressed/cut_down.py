"""A closed skin cut to few triangles, some of it kept finer, each patch with room of its own in a small picture."""
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import bpy
import numpy as np

MARGIN = 3
"""Points left between the patches of the picture."""
READINESS = "readiness"
STEEPEST = 1.15
"""How far, in radians, faces of one patch may turn from one another."""


@dataclass(frozen=True)
class Skin:
    """The skin's points, its triangles, and where each corner of each triangle lies in the picture."""

    points: np.ndarray
    triangles: np.ndarray
    uvs: np.ndarray


def upright(points: np.ndarray) -> np.ndarray:
    return np.c_[points[:, 0], points[:, 2], -points[:, 1]]


def decimate(skin: bpy.types.Object, budget: int, readiness: np.ndarray) -> None:
    group = skin.vertex_groups.new(name=READINESS)
    for value in np.unique(readiness):
        group.add(np.flatnonzero(readiness == value).tolist(), float(value), "REPLACE")
    # Triangulated first: Blender's cut leaves holes when it has to do so itself.
    apply(skin, "TRIANGULATE")
    apply(skin, "DECIMATE", ratio=budget / len(skin.data.polygons), vertex_group=READINESS, vertex_group_factor=1.0, use_collapse_triangulate=True)


def apply(skin: bpy.types.Object, kind: str, **settings: Any) -> None:
    modifier = skin.modifiers.new(kind, kind)
    for name, value in settings.items():
        setattr(modifier, name, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def unfold(mesh: bpy.types.Mesh, size: Callable[[np.ndarray], np.ndarray], margin: float) -> None:
    """Lays the triangles out flat in patches, those of one size together, each patch as large as `size` says of its middle."""
    mesh.uv_layers.new(name="UVMap")
    sizes = size(np.array([polygon.center[:] for polygon in mesh.polygons]))
    for wanted in np.unique(sizes):
        for polygon, own in zip(mesh.polygons, sizes):
            polygon.select = bool(own == wanted)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.uv.smart_project(angle_limit=STEEPEST, island_margin=0.01)
        bpy.ops.object.mode_set(mode="OBJECT")
    places = np.empty(len(mesh.loops) * 2)
    mesh.uv_layers.active.data.foreach_get("uv", places)
    places = places.reshape(-1, 3, 2) * patch_scale(mesh, places.reshape(-1, 3, 2), sizes)[:, None, None]
    mesh.uv_layers.active.data.foreach_set("uv", places.reshape(-1))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", shape_method="AABB", margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def patch_scale(mesh: bpy.types.Mesh, places: np.ndarray, sizes: np.ndarray) -> np.ndarray:
    """How much each triangle's patch must grow so that a metre on it is drawn as large as its size asks: unfolding filled the picture with each size on its own."""
    edges = places[:, 1:] - places[:, :1]
    drawn = np.abs(edges[:, 0, 0] * edges[:, 1, 1] - edges[:, 0, 1] * edges[:, 1, 0]) / 2
    area = np.array([polygon.area for polygon in mesh.polygons])
    scale = np.ones(len(sizes))
    for size in np.unique(sizes):
        own = sizes == size
        scale[own] = size * np.sqrt(area[own].sum() / max(drawn[own].sum(), 1e-9))
    return scale


def read(mesh: bpy.types.Mesh) -> Skin:
    places = np.empty(len(mesh.loops) * 2)
    mesh.uv_layers.active.data.foreach_get("uv", places)
    points = np.array([vertex.co[:] for vertex in mesh.vertices])
    uvs = places.reshape(-1, 3, 2)
    # Pictures count their rows from the top.
    return Skin(upright(points), np.array([polygon.vertices[:] for polygon in mesh.polygons]), np.stack([uvs[..., 0], 1 - uvs[..., 1]], -1))
