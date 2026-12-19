"""Small Blender helpers shared by the pipeline scripts."""
import sys

import bpy  # must load before bmesh
import bmesh
from mathutils import Matrix


def script_args() -> list[str]:
    """The script's own arguments: after "--" when Blender runs it, else after the script's name (Python with bpy)."""
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(obj: bpy.types.Object) -> bpy.types.Object:
    if obj.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(obj)
    return obj


def duplicate(obj: bpy.types.Object, name: str) -> bpy.types.Object:
    copy = obj.copy()
    copy.data = obj.data.copy()
    copy.name = name
    copy.data.name = name
    return link(copy)


def set_active(obj: bpy.types.Object) -> None:
    bpy.context.view_layer.update()
    for other in bpy.context.view_layer.objects:
        if other is not None:
            other.select_set(False)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def group_weights(obj: bpy.types.Object) -> list[dict[str, float]]:
    """Vertex index -> {group name: weight}."""
    names = {g.index: g.name for g in obj.vertex_groups}
    return [{names[g.group]: g.weight for g in v.groups if g.group in names} for v in obj.data.vertices]


def keep_faces(obj: bpy.types.Object, keep) -> None:
    """Delete every face for which keep(face_vertex_indices) is false, and loose vertices after it."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    doomed = [f for f in bm.faces if not keep([v.index for v in f.verts])]
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def inflate(obj: bpy.types.Object, distance: float) -> None:
    """Push every vertex out along its normal: cloth over skin."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * distance
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def apply_modifier(obj: bpy.types.Object, name: str) -> None:
    set_active(obj)
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.modifier_apply(modifier=name)


def decimate(obj: bpy.types.Object, ratio: float) -> None:
    mod = obj.modifiers.new("decimate", "DECIMATE")
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    applied_first(obj, mod)


def applied_first(obj: bpy.types.Object, mod: bpy.types.Modifier) -> None:
    """A modifier applied before the others, such as the armature, so the rest shape is what it changes."""
    while obj.modifiers[0] != mod:
        set_active(obj)
        with bpy.context.temp_override(object=obj, active_object=obj):
            bpy.ops.object.modifier_move_up(modifier=mod.name)
    apply_modifier(obj, mod.name)


def decimate_to(obj: bpy.types.Object, most: int) -> None:
    """Fewer triangles, down to about this many; a mesh with no more than that is left as it is."""
    count = triangles(obj)
    if count > most:
        decimate(obj, most / count)


def keep_face_indices(obj: bpy.types.Object, kept: set[int]) -> None:
    """Delete every face whose index isn't kept, and loose vertices after it."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in kept], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def triangles(obj: bpy.types.Object) -> int:
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def identity() -> Matrix:
    return Matrix.Identity(4)
