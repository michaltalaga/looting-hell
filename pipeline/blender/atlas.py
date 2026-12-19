"""One mesh with one texture: a figure's meshes joined, cut down to a triangle budget, unwrapped afresh and
their colours baked from the full meshes into one texture, so the game reads a small file and draws the
figure in one call. Faces marked as looked at (a face's own) get more of the texture than their size."""
import math

import bpy  # must load before bmesh
import bmesh

import blib

LOOKED_AT = "looked_at"  # a face attribute: faces the camera dwells on, given more texture
LOOKED_AT_GAIN = 2.5  # how many times more pixels per metre, across and down, looked-at faces get
LOOKED_AT_KEPT = 4  # how much harder cutting a looked-at face's triangles is than any other's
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
    for obj in meshes:
        plain(obj)
        if LOOKED_AT not in obj.data.attributes:
            mark_looked_at(obj, lambda _: False)
    target = meshes[0]
    blib.set_active(target)
    for obj in meshes:
        obj.select_set(True)
    with bpy.context.temp_override(active_object=target, selected_editable_objects=meshes):
        bpy.ops.object.join()
    target.name = target.data.name = name
    return target


def decimated(obj: bpy.types.Object, most: int) -> None:
    """Fewer triangles, down to about this many, cut from the looked-at faces less, alike on both sides."""
    count = blib.triangles(obj)
    if count <= most:
        return
    looked = [False] * len(obj.data.polygons)
    obj.data.attributes[LOOKED_AT].data.foreach_get("value", looked)
    looked_vertices = {index for face, is_looked in zip(obj.data.polygons, looked) if is_looked for index in face.vertices}
    # The modifier cuts where the group's weight is high, and never where it is 0.
    cut = obj.vertex_groups.new(name=LOOKED_AT)
    cut.add([index for index in range(len(obj.data.vertices)) if index not in looked_vertices], 1.0, "REPLACE")
    cut.add(sorted(looked_vertices), 1 / LOOKED_AT_KEPT, "REPLACE")
    modifier = obj.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = most / count
    modifier.use_collapse_triangulate = True
    modifier.use_symmetry = True
    modifier.vertex_group = cut.name
    blib.applied_first(obj, modifier)
    obj.vertex_groups.remove(obj.vertex_groups[LOOKED_AT])  # found again: applying the modifier moved the groups
    # The pieces' own normals don't survive the cut: shade it smooth again, or every triangle shows.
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
    source = joined(meshes, f"{name}.full")
    target = blib.duplicate(source, name)
    decimated(target, triangles)
    unwrap(target)
    bake_colours(source, target, size)
    target.data.attributes.remove(target.data.attributes[LOOKED_AT])
    mesh = source.data
    bpy.data.objects.remove(source, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    rig.data.pose_position = pose
    return target

