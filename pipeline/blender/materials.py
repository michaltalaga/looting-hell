"""The shared material library, box UVs for tiling, and baked shading in vertex colours."""
import bpy  # must load before bmesh
import bmesh

import blib

# name: (texture, metres per tile, metallic, roughness)
LIBRARY = {
    "skin": ("skin", 0.35, 0.0, 0.6),
    "linen": ("linen", 0.35, 0.0, 0.9),
    "wool": ("wool", 0.3, 0.0, 0.95),
    "leather": ("leather", 0.3, 0.0, 0.7),
    "iron": ("iron", 0.25, 0.6, 0.55),
    "steel": ("steel", 0.25, 0.8, 0.35),
    "wood": ("wood", 0.4, 0.0, 0.8),
    "scales": ("scales", 0.15, 0.0, 0.5),
    "flesh": ("skin", 0.2, 0.0, 0.5),
    "eye": (None, 1.0, 0.0, 0.2),
}
TINTS = {"flesh": (0.55, 0.12, 0.1), "eye": (0.05, 0.04, 0.04)}
PART_MATERIAL = {
    "body": "skin", "head": "skin", "eyes": "eye", "stump": "flesh",
    "shirt": "linen", "trousers": "wool", "skirt": "wool", "boots": "leather", "breastplate": "iron",
}
# Region tints multiplied into the vertex colours of the skin, by MPFB vertex group.
REGION_TINT = {"lips": (0.75, 0.42, 0.4), "scalp": (0.32, 0.25, 0.2), "fingernails": (0.95, 0.85, 0.8)}
AO_SAMPLES = 24
INNER = ("body", "head")
AO_DISTANCE = 0.12


# Where the tiling textures are; build_body.py sets it.
textures_dir = ""


def library_material(name: str) -> bpy.types.Material:
    found = bpy.data.materials.get(name)
    if found:
        return found
    texture, size, metal, rough = LIBRARY[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if texture:
        image = nodes.new("ShaderNodeTexImage")
        image.image = bpy.data.images.load(f"{textures_dir}/{texture}.jpg", check_existing=True)
        links.new(image.outputs["Color"], bsdf.inputs["Base Color"])
        if name in TINTS:
            mix = nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            links.new(image.outputs["Color"], mix.inputs[6])
            mix.inputs[7].default_value = (*TINTS[name], 1)
            links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*TINTS[name], 1)
    return mat


def box_uvs(obj: bpy.types.Object, tile: float) -> None:
    """World-scale box projection: one texture tile per `tile` metres, same density on every part."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        a, b = [(1, 2), (0, 2), (0, 1)][axis]
        for loop in face.loops:
            co = loop.vert.co
            loop[uv].uv = (co[a] / tile, co[b] / tile)
    bm.to_mesh(obj.data)
    bm.free()


def scale_uvs(obj: bpy.types.Object, factor: float) -> None:
    for loop_uv in obj.data.uv_layers.active.data:
        loop_uv.uv = loop_uv.uv * factor


def assign(obj: bpy.types.Object, name: str) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(library_material(name))


def bake_shading(objects: list[bpy.types.Object], skin: list[bpy.types.Object]) -> None:
    """Ambient occlusion into a colour attribute: creases and covered skin go darker."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = AO_SAMPLES
    scene.world = scene.world or bpy.data.worlds.new("world")
    for obj in objects:
        attr = obj.data.color_attributes.get("shade") or obj.data.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        obj.data.color_attributes.active_color = attr
        obj.data.attributes.default_color_name = attr.name
    meshes = [o for o in scene.objects if o.type == "MESH"]
    for obj in objects:
        # Only the skin and the part itself cast shadow: outer layers may be left off at runtime, and other copies aren't there.
        for other in meshes:
            other.hide_render = other is not obj and other not in skin
        blib.set_active(obj)
        with bpy.context.temp_override(active_object=obj, object=obj, selected_objects=[obj]):
            bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    for other in meshes:
        other.hide_render = False


def tint_regions(obj: bpy.types.Object) -> None:
    attr = obj.data.color_attributes.get("shade")
    groups = {g.name: g.index for g in obj.vertex_groups}
    wanted = {groups[n]: c for n, c in REGION_TINT.items() if n in groups}
    if not attr or not wanted:
        return
    tint_of = {}
    for v in obj.data.vertices:
        for g in v.groups:
            if g.group in wanted and g.weight > 0.5:
                tint_of[v.index] = wanted[g.group]
    for loop in obj.data.loops:
        tint = tint_of.get(loop.vertex_index)
        if tint:
            c = attr.data[loop.index].color
            attr.data[loop.index].color = (c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], 1)


def dress(parts: dict[str, bpy.types.Object]) -> None:
    for name, obj in parts.items():
        material = PART_MATERIAL[name]
        assign(obj, material)
        if material == "skin":
            scale_uvs(obj, 4.0)
        else:
            box_uvs(obj, LIBRARY[material][1])
    bake_shading(list(parts.values()), [parts[name] for name in INNER])
    for name in ("body", "head"):
        tint_regions(parts[name])
