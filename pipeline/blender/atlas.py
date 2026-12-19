"""One mesh with one texture: a figure's meshes cut down to a triangle budget, each its share, joined,
unwrapped afresh and their colours baked from the full meshes into one texture, so the game reads a small
file and draws the figure in one call. Faces marked as looked at (a face's own) keep more of their triangles
and get more of the texture than their size."""
import math

import bpy  # must load before bmesh
import bmesh
from mathutils.bvhtree import BVHTree

import blib

LOOKED_AT = "looked_at"  # a face attribute: faces the camera dwells on, given more triangles and texture
LOOKED_AT_GAIN = 2.5  # how many times more pixels per metre, across and down, looked-at faces get
LOOKED_AT_KEPT = 1.5  # how many times more of its own triangles a looked-at face keeps than any other
PINNED = "pinned"  # a vertex group: 0 where cutting a part must leave the vertex, on the line it was split from the rest
DECAL_GAP = 0.006  # metres: a mesh lying this close over others everywhere (eyebrows on skin) is only painted onto them
WELD = 1e-5  # metres: pinned vertices this close, on the two sides of a split, are one again
UNWRAP_ANGLE = math.radians(66)  # faces bent further apart than this go to separate islands
ISLAND_MARGIN = 0.004  # share of the texture left between islands, so colours don't bleed into neighbours
BAKE_REACH = 0.04  # metres out from the new surface the bake starts looking for the old one
BAKE_DEPTH = 0.08  # metres it looks in all
BAKE_BLEED = 4  # pixels each island's colours are carried past its edge
ROUGHNESS = 0.85


def mark_looked_at(obj: bpy.types.Object, looked_at) -> None:
    """Marks the faces for which looked_at(face_vertex_indices) is true."""
    attribute = obj.data.attributes.get(LOOKED_AT) or obj.data.attributes.new(LOOKED_AT, "BOOLEAN", "FACE")
    attribute.data.foreach_set("value", [bool(looked_at(list(face.vertices))) for face in obj.data.polygons])


def plain(obj: bpy.types.Object) -> None:
    """Only the UV map its texture reads, named alike on every mesh so they join into one; no vertex colours."""
    uv = obj.data.uv_layers
    kept = (uv.active.name if uv.active else None)
    for layer in [layer for layer in uv if layer.name != kept]:
        uv.remove(layer)
    if uv:
        uv[0].name = "UVMap"
    for attribute in list(obj.data.color_attributes):
        obj.data.color_attributes.remove(attribute)


def joined(meshes: list[bpy.types.Object], name: str) -> bpy.types.Object:
    target = meshes[0]
    blib.set_active(target)
    for obj in meshes:
        obj.select_set(True)
    with bpy.context.temp_override(active_object=target, selected_editable_objects=meshes):
        bpy.ops.object.join()
    target.name = target.data.name = name
    return target


def looked(obj: bpy.types.Object) -> list[bool]:
    flags = [False] * len(obj.data.polygons)
    if LOOKED_AT in obj.data.attributes:
        obj.data.attributes[LOOKED_AT].data.foreach_get("value", flags)
    return flags


def world_tree(obj: bpy.types.Object) -> BVHTree:
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    tree = BVHTree.FromBMesh(bm)
    bm.free()
    return tree


def painted_on(meshes: list[bpy.types.Object]) -> list[bpy.types.Object]:
    """The meshes lying over the others all over, such as eyebrows on skin: too thin to keep as shapes, they are only baked into the texture of what lies under them."""
    trees = {obj.name: world_tree(obj) for obj in meshes}

    def gap(obj: bpy.types.Object, point) -> float:
        found = [tree.find_nearest(point, DECAL_GAP) for name, tree in trees.items() if name != obj.name]
        return min((distance for *_, distance in found if distance is not None), default=math.inf)

    return [obj for obj in meshes if all(gap(obj, obj.matrix_world @ vertex.co) <= DECAL_GAP for vertex in obj.data.vertices)]


def split_by_look(obj: bpy.types.Object) -> list[bpy.types.Object]:
    """The mesh as its looked-at faces and its other faces, apart, so each keeps its own share of triangles; the vertices
    on the line between them are pinned, so cutting either side leaves the line where it is and the two weld again."""
    flags = looked(obj)
    pinned = obj.vertex_groups.new(name=PINNED)
    pinned.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    if all(flags) or not any(flags):
        return [obj]
    sides: dict[int, set[bool]] = {}
    for face, flag in zip(obj.data.polygons, flags):
        for index in face.vertices:
            sides.setdefault(index, set()).add(flag)
    pinned.add([index for index, flagged in sides.items() if len(flagged) == 2], 0.0, "REPLACE")
    rest = blib.duplicate(obj, f"{obj.name}.rest")
    blib.keep_face_indices(obj, {index for index, flag in enumerate(flags) if flag})
    blib.keep_face_indices(rest, {index for index, flag in enumerate(flags) if not flag})
    return [obj, rest]


def budgets(parts: list[bpy.types.Object], triangles: int) -> list[int]:
    """Each part's share of the triangle budget: the same share of its own triangles for every part, more for looked-at
    ones; a part never gets more than it has, and what it doesn't need goes to the others."""
    counts = [blib.triangles(part) for part in parts]
    weights = [LOOKED_AT_KEPT if any(looked(part)) else 1 for part in parts]
    kept: list[int | None] = [None] * len(parts)
    left = triangles
    while any(share is None for share in kept):
        open_parts = [index for index, share in enumerate(kept) if share is None]
        scale = left / sum(counts[index] * weights[index] for index in open_parts)
        whole = [index for index in open_parts if counts[index] * weights[index] * scale >= counts[index]]
        if not whole:
            for index in open_parts:
                kept[index] = max(1, round(counts[index] * weights[index] * scale))
            break
        for index in whole:
            kept[index] = counts[index]
            left -= counts[index]
    return [share or 0 for share in kept]


def decimated(obj: bpy.types.Object, most: int) -> None:
    """Fewer triangles, down to about this many, alike on both sides, never moving its pinned vertices."""
    count = blib.triangles(obj)
    if count <= most:
        return
    modifier = obj.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = most / count
    modifier.use_collapse_triangulate = True
    modifier.use_symmetry = True
    modifier.vertex_group = PINNED  # the modifier cuts where the group's weight is high, and never where it is 0
    blib.applied_first(obj, modifier)


def welded(obj: bpy.types.Object) -> None:
    """The pinned vertices on both sides of each split made one again, the pins gone, and the whole shaded smooth: the pieces' own normals don't survive the cut, or every triangle shows."""
    group = obj.vertex_groups[PINNED].index
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    deform = bm.verts.layers.deform.verify()
    seam = [vertex for vertex in bm.verts if vertex[deform].get(group, 1.0) == 0.0]
    bmesh.ops.remove_doubles(bm, verts=seam, dist=WELD)
    bm.to_mesh(obj.data)
    bm.free()
    obj.vertex_groups.remove(obj.vertex_groups[PINNED])
    blib.set_active(obj)
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for name in ("sharp_edge", "sharp_face"):
        if name in obj.data.attributes:
            obj.data.attributes.remove(obj.data.attributes[name])


def islands(bm: bmesh.types.BMesh, uv: bmesh.types.BMLayerItem) -> list[list[bmesh.types.BMFace]]:
    """The UV islands: faces joined by edges whose two sides meet in the UV map too."""
    parent = list(range(len(bm.faces)))

    def root(index: int) -> int:
        while parent[index] != index:
            parent[index] = parent[parent[index]]
            index = parent[index]
        return index

    for edge in bm.edges:
        if len(edge.link_loops) != 2:
            continue
        first, second = edge.link_loops
        # The other face's loop runs the other way along the edge.
        if (first[uv].uv - second.link_loop_next[uv].uv).length < 1e-6 and (first.link_loop_next[uv].uv - second[uv].uv).length < 1e-6:
            parent[root(first.face.index)] = root(second.face.index)
    grouped: dict[int, list[bmesh.types.BMFace]] = {}
    for face in bm.faces:
        grouped.setdefault(root(face.index), []).append(face)
    return list(grouped.values())


def unwrap(obj: bpy.types.Object) -> None:
    """A fresh UV map, in islands as large as their faces, the looked-at ones larger, packed into one square."""
    for layer in list(obj.data.uv_layers):
        obj.data.uv_layers.remove(layer)
    obj.data.uv_layers.new(name="UVMap")
    blib.set_active(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=UNWRAP_ANGLE, island_margin=ISLAND_MARGIN, scale_to_bounds=False)
    bm = bmesh.from_edit_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv = bm.loops.layers.uv.active
    looked = bm.faces.layers.bool.get(LOOKED_AT)
    for island in islands(bm, uv):
        if looked is None or sum(face[looked] for face in island) * 2 < len(island):
            continue
        loops = [loop for face in island for loop in face.loops]
        centre = sum((loop[uv].uv for loop in loops), loops[0][uv].uv * 0) / len(loops)
        for loop in loops:
            loop[uv].uv = centre + (loop[uv].uv - centre) * LOOKED_AT_GAIN
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=ISLAND_MARGIN)
    bpy.ops.object.mode_set(mode="OBJECT")


def colour_material(name: str, size: int) -> tuple[bpy.types.Material, bpy.types.Image]:
    """A plain material showing one texture, its colour only (the game lights it itself), waiting to be baked into."""
    image = bpy.data.images.new(name, size, size)
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = ROUGHNESS
    bsdf.inputs["Metallic"].default_value = 0
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    material.node_tree.links.new(texture.outputs["Color"], bsdf.inputs["Base Color"])
    nodes.active = texture
    return material, image


def bake_colours(source: bpy.types.Object, target: bpy.types.Object, size: int) -> None:
    """The source's colours, as its own materials show them, baked into one new texture on the target."""
    material, image = colour_material(target.name, size)
    target.data.materials.clear()
    target.data.materials.append(material)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.cage_extrusion = BAKE_REACH
    bake.max_ray_distance = BAKE_DEPTH
    bake.margin = BAKE_BLEED
    bake.use_pass_direct = bake.use_pass_indirect = False
    bake.use_pass_color = True
    blib.set_active(target)
    source.select_set(True)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})
    image.pack()


def one_mesh(meshes: list[bpy.types.Object], rig: bpy.types.Object, triangles: int, size: int, name: str) -> bpy.types.Object:
    """The meshes as one, of at most about this many triangles, with one texture of this side: the meshes given are gone."""
    pose = rig.data.pose_position
    rig.data.pose_position = "REST"
    for obj in meshes:
        plain(obj)  # every mesh with the same one UV map and the same attributes, so they join into one
        if LOOKED_AT not in obj.data.attributes:
            mark_looked_at(obj, lambda _: False)
    decals = painted_on(meshes)
    parts = [part for obj in meshes if obj not in decals for part in split_by_look(blib.duplicate(obj, f"{obj.name}.cut"))]
    for part, most in zip(parts, budgets(parts, triangles)):
        decimated(part, most)
    target = joined(parts, name)
    welded(target)
    source = joined(meshes, f"{name}.full")
    unwrap(target)
    bake_colours(source, target, size)
    target.data.attributes.remove(target.data.attributes[LOOKED_AT])
    mesh = source.data
    bpy.data.objects.remove(source, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    rig.data.pose_position = pose
    return target
