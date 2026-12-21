"""Renders a model in plain grey clay from four sides, orthographic and at one scale: from the front, from the side it
faces left in, from behind and from the side it faces right in (the order Pixal3D and FLUX's sheets use). Each view is
kept with its outline as alpha (<out>-0.png to -3.png), and the four as a 2x2 sheet on light grey (<out>.png).

A family's body rendered so ("guide") is what FLUX dresses as a fighter in four views, so they agree in 3D; a made model
rendered so ("clay") is what FLUX repaints, so the painting's features lie on the model's own shapes. The guide is lit
evenly, its background the light grey of the sky; the clay is lit darker, so its shapes read, its views cut out.

Usage: blender --background --python clay_views.py -- <model.glb> <guide|clay> <out prefix>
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
SHEET_GREY = (199, 199, 199)
CLAY = (0.45, 0.45, 0.45, 1)
CLAY_ROUGHNESS = 0.8
SAMPLES = 12
KEY_LIGHT = 2.5
KEY_TILT = math.radians(40)
KEY_TURN = math.radians(20)  # the light stands this far round from the camera, so the shapes read
CAMERA_DISTANCE = 10
TURNS = (0, 90, 180, -90)  # the camera's turn round the model: 0 in front (-Y); at 90 the model faces left
HIDDEN = ("Icosphere",)  # bone shapes some bodies carry
SKY = {"guide": 0.78, "clay": 0.35}  # the light from all round, grey
# the sheet's ground: the guide's is the grey its sky shows (FLUX was tuned on it); each view is also kept cut out,
# its outline being the body's, which the cut-out of what is drawn over it needs
SHEET_GROUND = {"guide": (229, 229, 229), "clay": SHEET_GREY}


def rest_pose() -> None:
    for obj in bpy.data.objects:
        if obj.type == "ARMATURE":
            if obj.animation_data:
                obj.animation_data.action = None
            obj.data.pose_position = "REST"
    bpy.context.view_layer.update()


def shown_meshes() -> list:
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH" and not obj.name.startswith(HIDDEN) and not obj.name.startswith("far-")]
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            obj.hide_render = obj not in meshes
    return meshes


def bounds(meshes: list) -> tuple[Vector, Vector]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.evaluated_get(depsgraph).to_mesh().vertices]
    return Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)])


def clay_scene(meshes: list, look: str) -> tuple:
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
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (SKY[look], SKY[look], SKY[look], 1)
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


def main(model: str, look: str, out: str) -> None:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=model)
    rest_pose()
    meshes = shown_meshes()
    lo, hi = bounds(meshes)
    centre = (lo + hi) / 2
    key, camera = clay_scene(meshes, look)
    camera.data.ortho_scale = max(hi - lo) / FILL
    sheet = Image.new("RGB", (CELL * 2, CELL * 2), SHEET_GROUND[look])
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
    main(*blib.script_args()[:3])
