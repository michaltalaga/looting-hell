"""Renders a family's bare body in plain grey clay from four sides, orthographic and at one scale: from the front, from
the side it faces left in, from behind and from the side it faces right in (the order Pixal3D and FLUX's sheets use), as
a 2x2 sheet on light grey (<out>.png; each view also as <out>-0.png to -3.png). This guide is what FLUX dresses as a
fighter in four views, so they agree in 3D. It is lit evenly, its background the light grey of the sky.

Usage: blender --background --python clay_views.py -- <body.glb> <out prefix>
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from PIL import Image  # noqa: E402

import blib  # noqa: E402

CELL = 1024
FILL = 0.85  # the model's largest extent (a person's height, a dog's length) as a share of its cell
CLAY = (0.45, 0.45, 0.45, 1)
CLAY_ROUGHNESS = 0.8
SAMPLES = 12
KEY_LIGHT = 2.5
KEY_TILT = math.radians(40)
KEY_TURN = math.radians(20)  # the light stands this far round from the camera, so the shapes read
CAMERA_DISTANCE = 10
TURNS = (0, 90, 180, -90)  # the camera's turn round the model: 0 in front (-Y); at 90 the model faces left
HIDDEN = ("Icosphere",)  # bone shapes some bodies carry
# the clothes body.py dresses a game body in, every one at once in its file, for the looks to pick from (a game shows
# one look's): a fighter is drawn over the bare body, not a body in a breastplate, a short skirt and trousers at once
GARMENTS = ("shirt", "trousers", "skirt", "breastplate", "boots")
SKY = 0.78  # the light from all round, grey
SHEET_GROUND = (229, 229, 229)  # the grey the sky shows (FLUX was tuned on it)


def rest_pose() -> None:
    for obj in bpy.data.objects:
        if obj.type == "ARMATURE":
            if obj.animation_data:
                obj.animation_data.action = None
            obj.data.pose_position = "REST"
    bpy.context.view_layer.update()


def shown_meshes() -> list:
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH" and not obj.name.startswith(HIDDEN) and not obj.name.startswith("far-") and obj.name not in GARMENTS]
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            obj.hide_render = obj not in meshes
    return meshes


def bounds(meshes: list) -> tuple[Vector, Vector]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.evaluated_get(depsgraph).to_mesh().vertices]
    return Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)])


def clay_scene(meshes: list) -> tuple:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = CELL
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (SKY, SKY, SKY, 1)
    clay = bpy.data.materials.new("clay")
    clay.use_nodes = True
    clay.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = CLAY
    clay.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = CLAY_ROUGHNESS
    for obj in meshes:
        obj.data.materials.clear()
        obj.data.materials.append(clay)
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "SUN"))
    key.data.energy = KEY_LIGHT
    scene.collection.objects.link(key)
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.type = "ORTHO"
    scene.collection.objects.link(camera)
    scene.camera = camera
    return key, camera


def main(model: str, out: str) -> None:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=model)
    rest_pose()
    meshes = shown_meshes()
    lo, hi = bounds(meshes)
    centre = (lo + hi) / 2
    key, camera = clay_scene(meshes)
    camera.data.ortho_scale = max(hi - lo) / FILL
    sheet = Image.new("RGB", (CELL * 2, CELL * 2), SHEET_GROUND)
    for i, degrees in enumerate(TURNS):
        turn = math.radians(degrees)
        key.rotation_euler = (KEY_TILT, 0, turn + KEY_TURN)
        camera.location = centre + Vector((math.sin(turn), -math.cos(turn), 0)) * CAMERA_DISTANCE
        camera.rotation_euler = (centre - camera.location).to_track_quat("-Z", "Y").to_euler()
        path = f"{out}-{i}.png"
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        view = Image.open(path).convert("RGBA")
        sheet.paste(view, ((i % 2) * CELL, (i // 2) * CELL), view)
    sheet.save(f"{out}.png")
    print("clay views", out, "largest extent", round(max(hi - lo), 3))


if __name__ == "__main__":
    main(*blib.script_args()[:2])
