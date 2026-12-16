"""Fewer triangles where they can't be seen: the skin that a layer of clothes covers is a piece of its
own, "body-under-boots" for the boots, which the game draws with the body only where that layer isn't worn.
"""
import bmesh
import bpy
from mathutils.bvhtree import BVHTree

import blib

UNDER = "-under-"
# Clothes that cover skin, first to last: skin under two of them goes with the first.
COVERING = ("boots", "trousers", "shirt")
# Skin this close to a layer of clothes is under it, in metres.
COVER_DISTANCE = 0.02
# Rings of vertices along a layer's edges whose faces don't count as cover, so skin stays under its hems and no gap shows there.
HEM_RINGS = 2


def cut_covered_skin(skin: bpy.types.Object, layers: dict[str, bpy.types.Object]) -> dict[str, bpy.types.Object]:
    """Moves the skin each layer covers into a piece of its own, "<skin>-under-<layer>"; the skin keeps the rest."""
    covers = [(layer, covered_test(obj)) for layer, obj in layers.items()]
    owners = [owner_of(skin, face, covers) for face in skin.data.polygons]
    pieces = {}
    for layer in layers:
        faces = {index for index, owner in enumerate(owners) if owner == layer}
        if not faces:
            continue
        piece = blib.duplicate(skin, skin.name + UNDER + layer)
        blib.keep_face_indices(piece, faces)
        pieces[piece.name] = piece
    blib.keep_face_indices(skin, {index for index, owner in enumerate(owners) if owner is None})
    return pieces


def owner_of(skin: bpy.types.Object, face: bpy.types.MeshPolygon, covers) -> str | None:
    """The first layer that covers every corner of the face, if any."""
    corners = [skin.data.vertices[index].co for index in face.vertices]
    for layer, covered in covers:
        if all(covered(co) for co in corners):
            return layer
    return None


def covered_test(layer: bpy.types.Object):
    """Whether a point (in the layer's own space, which every part shares) lies under the layer, away from its hems."""
    bm = bmesh.new()
    bm.from_mesh(layer.data)
    hem = {v for e in bm.edges if e.is_boundary for v in e.verts}
    for _ in range(HEM_RINGS - 1):
        hem |= {other for v in hem for e in v.link_edges for other in e.verts}
    inner = [f for f in bm.faces if not any(v in hem for v in f.verts)]
    tree = BVHTree.FromPolygons([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in inner]) if inner else None
    bm.free()
    return lambda co: tree is not None and tree.find_nearest(co, COVER_DISTANCE)[0] is not None
