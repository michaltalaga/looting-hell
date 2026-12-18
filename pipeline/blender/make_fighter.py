"""Makes one fighter: an MPFB body in a gown fitted to it, with its animations, as one GLB.

Usage: blender --background --python make_fighter.py -- <spec.json> <sources folder> <out.glb>
(or a Python with the bpy module: python make_fighter.py <spec.json> <sources folder> <out.glb>)

The spec holds:
- body: the body's spec, as build_body.py takes it;
- cloth: a picture of the gown's cloth, or null for the library's wool tinted with colour;
- colour, trim: the gown's and the cuffs' colours, as sRGB from 0 to 1.
The sources folder holds the textures and the animations. The script prints one line starting with
REPORT and a JSON object: seconds taken and triangles per part.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import blib  # noqa: E402
import body  # noqa: E402
import detail  # noqa: E402
import gown  # noqa: E402
import materials  # noqa: E402
import retarget  # noqa: E402

CLOTH_TILE = 0.25  # metres of gown one picture of its cloth covers
TRIM_TILE = 0.12
OTHER_CLOTHES = ("shirt", "trousers", "skirt", "breastplate")


def linear(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def tinted(base: str, colour: tuple, name: str) -> bpy.types.Material:
    """A copy of a library material, its texture multiplied by a colour (linear)."""
    mat = materials.library_material(base).copy()
    mat.name = name
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    image = next(n for n in nodes if n.type == "TEX_IMAGE")
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1
    links.new(image.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (*colour, 1)
    links.new(mix.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
    mat.use_backface_culling = False
    return mat


def cloth_material(picture: str, name: str) -> bpy.types.Material:
    """The gown's cloth, from its picture."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.95
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(picture, check_existing=True)
    mat.node_tree.links.new(image.outputs["Color"], bsdf.inputs["Base Color"])
    mat.use_backface_culling = False
    return mat


def dress_gown(pieces: dict, spec: dict) -> None:
    colour = tuple(float(c) for c in linear(np.array(spec.get("colour") or [0.62, 0.07, 0.06])))
    trim = tuple(float(c) for c in linear(np.array(spec.get("trim") or [0.92, 0.88, 0.8])))
    cloth = cloth_material(spec["cloth"], "gown") if spec.get("cloth") else tinted("wool", colour, "gown")
    for name in ("gown", "gown-skirt"):
        pieces[name].data.materials.clear()
        pieces[name].data.materials.append(cloth)
        materials.box_uvs(pieces[name], CLOTH_TILE)
    cuffs = pieces["gown-cuffs"]
    cuffs.data.materials.clear()
    cuffs.data.materials.append(tinted("linen", trim, "gown-cuffs"))
    materials.box_uvs(cuffs, TRIM_TILE)


def main(spec_path: str, sources: str, out: str) -> None:
    started = time.time()
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    materials.textures_dir = str(Path(sources) / "textures")
    blib.reset_scene()
    human, rig = body.make_human(spec["body"])
    height = human.dimensions.z
    body.add_sockets(rig)
    fit, pieces = gown.make_gown(human, rig)
    parts = body.split_parts(human, rig, height)
    for name in OTHER_CLOTHES:
        bpy.data.objects.remove(parts.pop(name))
    for name, obj in parts.items():
        blib.decimate_to(obj, body.NEAR_TRIANGLES[name])
        for poly in obj.data.polygons:
            poly.use_smooth = True
    materials.PART_MATERIAL.update({"gown": "wool", "gown-cuffs": "linen", "gown-skirt": "wool"})
    everything = {**parts, **pieces}
    materials.dress(everything)
    dress_gown(pieces, spec)
    gown.shade_band(fit, pieces["gown-skirt"])
    for piece in detail.cut_covered_skin(parts["body"], {"gown": pieces["gown"]}).values():
        bpy.data.objects.remove(piece)
    gown.drop_covered_skin(parts["body"], fit)
    rig.name = f"{spec['body'].get('name', 'fighter')}.rig"
    retarget.add_clips(rig, str(Path(sources) / "animations"))
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animation_mode="ACTIONS", export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    report = {"seconds": round(time.time() - started, 1), "triangles": {o.name: blib.triangles(o) for o in bpy.data.objects if o.type == "MESH"}}
    print("REPORT " + json.dumps(report), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:3])
