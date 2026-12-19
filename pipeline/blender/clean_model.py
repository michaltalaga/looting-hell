"""Makes a game model from a model made elsewhere: imported from a file, or made by AI from a picture.

Usage: blender --background --python clean_model.py -- <in> part <length> <out.glb>
       blender --background --python clean_model.py -- <in> prop <height> <out.glb>
       blender --background --python clean_model.py -- <in> building <width> <out.glb>
(or a Python with the bpy module: python clean_model.py <in> ...)

It keeps the meshes alone, joined into one with their materials and textures, and scales them
uniformly: a part so its longest side is its length, centred on the origin, where its fit at the
socket moves it from; a prop so it is as tall as its height, standing on the origin at the bottom
centre of its footprint; a building likewise, but so its footprint's longer side is its width. A model with more triangles than a game piece may have is simplified, and
its metal is toned down for the game's light.
The script prints one line starting with REPORT and a JSON object: seconds taken and triangles.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import blib  # noqa: E402

# The most triangles each kind of model may keep: a part is small on screen, a prop is drawn many times,
# a camp's building is drawn once but beside a dozen others.
MAX_TRIANGLES = {"part": 6000, "prop": 20000, "building": 15000}
# The share of its metalness a surface keeps. The game lights its scenes without reflections, in which
# full metal (as models made by AI have) shows black but for a few specks of light.
METAL_KEPT = 0.5


def imported(path: str) -> None:
    suffix = Path(path).suffix.lower()
    if suffix in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif suffix == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif suffix == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    else:
        raise SystemExit(f"Can't import {suffix} files")


def meshes_joined() -> bpy.types.Object:
    """Every mesh of the scene as one object, with its transforms applied; nothing else is kept."""
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit("The file holds no mesh")
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)
    for obj in meshes:
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = world
        blib.set_active(obj)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    blib.set_active(meshes[0])
    for obj in meshes:
        obj.select_set(True)
    with bpy.context.temp_override(active_object=meshes[0], selected_editable_objects=meshes):
        bpy.ops.object.join()
    return meshes[0]


def bounds(obj: bpy.types.Object) -> tuple[Vector, Vector]:
    points = [vert.co for vert in obj.data.vertices]
    return Vector(tuple(min(p[i] for p in points) for i in range(3))), Vector(tuple(max(p[i] for p in points) for i in range(3)))


def placed(obj: bpy.types.Object, scale: float, anchor: Vector) -> None:
    """Moves the anchor point to the origin and scales the mesh about it."""
    obj.data.transform(Matrix.Diagonal((scale, scale, scale, 1)) @ Matrix.Translation(-anchor))
    obj.data.update()


def as_part(obj: bpy.types.Object, length: float) -> None:
    low, high = bounds(obj)
    placed(obj, length / max(high - low), (low + high) / 2)


def as_prop(obj: bpy.types.Object, height: float) -> None:
    low, high = bounds(obj)
    placed(obj, height / (high.z - low.z), Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z)))


def as_building(obj: bpy.types.Object, width: float) -> None:
    low, high = bounds(obj)
    placed(obj, width / max(high.x - low.x, high.y - low.y), Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z)))


def simplified(obj: bpy.types.Object, most: int) -> None:
    triangles = blib.triangles(obj)
    if triangles <= most:
        return
    decimate = obj.modifiers.new("simpler", "DECIMATE")
    decimate.ratio = most / triangles
    blib.set_active(obj)
    bpy.ops.object.modifier_apply(modifier=decimate.name)


def metal_softened(obj: bpy.types.Object) -> None:
    """Scales every material's metalness by METAL_KEPT, as a factor the glTF exporter writes (metallicFactor)."""
    for material in obj.data.materials:
        if material is None or material.node_tree is None:
            continue
        nodes, links = material.node_tree.nodes, material.node_tree.links
        for bsdf in [node for node in nodes if node.type == "BSDF_PRINCIPLED"]:
            metallic = bsdf.inputs["Metallic"]
            if not metallic.is_linked:
                metallic.default_value *= METAL_KEPT
                continue
            source = metallic.links[0].from_node
            if source.type == "MATH" and source.operation == "MULTIPLY" and not source.inputs[1].is_linked:
                source.inputs[1].default_value *= METAL_KEPT
                continue
            factor = nodes.new("ShaderNodeMath")
            factor.operation = "MULTIPLY"
            factor.inputs[1].default_value = METAL_KEPT
            links.new(metallic.links[0].from_socket, factor.inputs[0])
            links.new(factor.outputs[0], metallic)


def main(source: str, kind: str, size: str, out: str) -> None:
    started = time.time()
    if kind not in MAX_TRIANGLES:
        raise SystemExit(f"Unknown kind {kind!r}: part, prop or building")
    blib.reset_scene()
    imported(source)
    obj = meshes_joined()
    if kind == "part":
        as_part(obj, float(size))
    elif kind == "building":
        as_building(obj, float(size))
    else:
        as_prop(obj, float(size))
    simplified(obj, MAX_TRIANGLES[kind])
    metal_softened(obj)
    triangles = blib.triangles(obj)
    blib.set_active(obj)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True)
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": triangles}), flush=True)


if __name__ == "__main__":
    main(*blib.script_args())
