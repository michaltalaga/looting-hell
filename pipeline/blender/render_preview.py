"""Renders a model to a small picture, seen from the front and a little to its right, for the content
editor to show what was made.

Usage: blender --background --python render_preview.py -- <in.glb> <out.png>
(or a Python with the bpy module: python render_preview.py <in.glb> <out.png>)
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import blib  # noqa: E402

PIXELS = 512
SAMPLES = 16
TURN = math.radians(25)  # how far round to the model's right the camera stands
LENS_ANGLE = math.radians(30)
MARGIN = 1.15  # room around the model in the picture
GROUND = (0.09, 0.07, 0.055, 1)  # the editor's own dark brown
KEY_LIGHT = 3.0
FILL_LIGHT = 0.6


def bounds() -> tuple[Vector, Vector]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    points = []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        evaluated = obj.evaluated_get(depsgraph)
        points += [evaluated.matrix_world @ v.co for v in evaluated.to_mesh().vertices]
        evaluated.to_mesh_clear()
    lo = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
    hi = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
    return lo, hi


def sun(name: str, strength: float, rotation: tuple) -> None:
    light = bpy.data.lights.new(name, "SUN")
    light.energy = strength
    blib.link(bpy.data.objects.new(name, light)).rotation_euler = rotation


def at_rest() -> None:
    """Every rig in its rest pose, and the shapes the importer draws bones with taken out."""
    for rig in [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]:
        if rig.animation_data:
            rig.animation_data.action = None
            for track in list(rig.animation_data.nla_tracks):
                rig.animation_data.nla_tracks.remove(track)
        shapes = {bone.custom_shape for bone in rig.pose.bones if bone.custom_shape}
        for bone in rig.pose.bones:
            bone.custom_shape = None
            bone.matrix_basis.identity()
        for shape in shapes:
            bpy.data.objects.remove(shape, do_unlink=True)
    bpy.context.view_layer.update()


def main(source: str, out: str) -> None:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=source)
    at_rest()
    lo, hi = bounds()
    centre = (lo + hi) / 2
    size = max(hi.z - lo.z, hi.x - lo.x) * MARGIN
    distance = size / 2 / math.tan(LENS_ANGLE / 2)
    camera = bpy.data.cameras.new("camera")
    camera.angle = LENS_ANGLE
    eye = blib.link(bpy.data.objects.new("camera", camera))
    # glTF's front faces -Y in Blender once imported; the camera stands there, turned a little to the right.
    eye.location = centre + Vector((math.sin(TURN), -math.cos(TURN), 0)) * distance
    eye.rotation_euler = (math.pi / 2, 0, TURN)
    scene = bpy.context.scene
    scene.camera = eye
    sun("key", KEY_LIGHT, (math.radians(50), 0, math.radians(30)))
    sun("fill", FILL_LIGHT, (math.radians(70), 0, math.radians(-120)))
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = GROUND
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.render.resolution_x = scene.render.resolution_y = PIXELS
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main(*blib.script_args()[:2])
