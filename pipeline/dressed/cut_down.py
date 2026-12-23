"""A figure's many layers as one closed skin of few triangles: only what is seen from outside, the head kept finer, each
patch with room of its own in a small picture."""
import sys
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent / "blender"))
from outer_skin import outer_skin

BLOCK = 0.007
"""The size of the blocks the figure is gathered into, in metres: about a quarter of an art pixel."""
SPACING = 0.6
"""How far apart, in blocks, the spots lie that say where the figure is."""
LEAST_VIEWS = 8
"""What fewer of the viewers round the figure see into is filled, out of about sixty."""
NARROWEST = 5
"""Gaps narrower than this, in blocks, are filled: an art pixel shows none of them."""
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


@dataclass(frozen=True)
class Spots:
    """Spots spread over triangles: which triangle each is on, and its shares of the triangle's corners."""

    triangle: np.ndarray
    shares: np.ndarray

    def of(self, values: np.ndarray, triangles: np.ndarray) -> np.ndarray:
        """Values given at the triangles' corners, at each spot."""
        return np.einsum("nc,nc...->n...", self.shares, values[triangles[self.triangle]])


def spots_on(points: np.ndarray, triangles: np.ndarray, apart: float) -> Spots:
    """Spots no farther apart than this over every triangle, however small."""
    corners = points[triangles]
    longest = np.max([np.linalg.norm(corners[:, one] - corners[:, other], axis=1) for one, other in ((0, 1), (1, 2), (2, 0))], axis=0)
    steps = np.maximum(1, np.ceil(longest / apart)).astype(int)
    owners, shares = [], []
    for count in np.unique(steps):
        row, column = np.meshgrid(np.arange(count + 1), np.arange(count + 1), indexing="ij")
        inside = (row + column) <= count
        grid = np.c_[row[inside], column[inside], count - row[inside] - column[inside]] / count
        with_these = np.flatnonzero(steps == count)
        owners.append(np.repeat(with_these, len(grid)))
        shares.append(np.tile(grid, (len(with_these), 1)))
    return Spots(np.concatenate(owners), np.concatenate(shares))


def cut_down(points: np.ndarray, triangles: np.ndarray, budget: int, fine: callable, picture: int) -> Skin:
    """The outer skin cut to `budget` triangles; `fine` says of any points how readily each may be cut, from 0 to 1, and how much larger its patch is drawn."""
    spots = spots_on(points, triangles, BLOCK * SPACING).of(points, triangles)
    # The skin's scripts, as Blender does, take the third axis as up.
    corners, faces = outer_skin(np.c_[spots[:, 0], -spots[:, 2], spots[:, 1]], BLOCK, LEAST_VIEWS, NARROWEST)
    bpy.ops.wm.read_homefile(use_empty=True)
    mesh = bpy.data.meshes.new("skin")
    mesh.from_pydata(corners.tolist(), [], faces.tolist())
    skin = bpy.data.objects.new("skin", mesh)
    bpy.context.collection.objects.link(skin)
    bpy.context.view_layer.objects.active = skin
    skin.select_set(True)
    decimate(skin, budget, fine(upright(corners))[0])
    unfold(skin.data, lambda middles: fine(upright(middles))[1], MARGIN / picture)
    return read(skin.data)


def upright(points: np.ndarray) -> np.ndarray:
    return np.c_[points[:, 0], points[:, 2], -points[:, 1]]


def decimate(skin: bpy.types.Object, budget: int, readiness: np.ndarray) -> None:
    group = skin.vertex_groups.new(name=READINESS)
    for value in np.unique(readiness):
        group.add(np.flatnonzero(readiness == value).tolist(), float(value), "REPLACE")
    # Triangulated first: Blender's cut leaves holes when it has to do so itself.
    apply(skin, "TRIANGULATE")
    apply(skin, "DECIMATE", ratio=budget / len(skin.data.polygons), vertex_group=READINESS, vertex_group_factor=1.0, use_collapse_triangulate=True)


def apply(skin: bpy.types.Object, kind: str, **settings: object) -> None:
    modifier = skin.modifiers.new(kind, kind)
    for name, value in settings.items():
        setattr(modifier, name, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def unfold(mesh: bpy.types.Mesh, size: callable, margin: float) -> None:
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
