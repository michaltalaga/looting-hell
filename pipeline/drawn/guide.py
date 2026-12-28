"""The picture an AI draws over: a figure's 3D model lit from the front and above, seen from its four sides side by side.

Usage: python guide.py <model.glb> <guide.png>, which says as JSON where each side is in the picture.
"""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))
from sides import BODY, ROOM, SHEET, SIDES, VIEW

GROUND = (104, 104, 108)
"""The plain grey round the figures."""
SAMPLES = 16
SUN = {"strength": 5.2, "softness": 0.6, "colour": (1, 0.88, 0.72)}
SKY = {"strength": 1.25, "colour": (0.35, 0.36, 0.42, 1)}
FAR = 5
"""How far off the camera stands, in metres."""


def draw_guide(model: Path, out: Path) -> dict[str, tuple[int, int]]:
    """Writes the picture, and says how far each side's view was moved in it, across and down."""
    with TemporaryDirectory() as folder:
        _render(model, Path(folder))
        views = {side.name: Image.open(Path(folder) / f"{side.name}.png").convert("RGBA") for side in SIDES}
    reach = {name: (box[0], box[2]) for name, view in views.items() if (box := view.getbbox())}
    gap = (SHEET[0] - sum(right - left for left, right in reach.values())) // (len(SIDES) + 1)
    down = (SHEET[1] - VIEW[1]) // 2
    sheet, across, places = Image.new("RGB", SHEET, GROUND), gap, {}
    for name, view in views.items():
        left, right = reach[name]
        cut = view.crop((left, 0, right, view.height))
        sheet.paste(cut, (across, down), cut)
        places[name] = (across - left, down)
        across += right - left + gap
    sheet.save(out)
    return places


def _render(model: Path, folder: Path) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(model))
    scene = bpy.context.scene
    rig = next(thing for thing in scene.objects if thing.type == "ARMATURE")
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    for thing in scene.objects:
        thing.hide_render = thing.type == "MESH" and thing.name != BODY
    # Blender's axes: up is +Z and the figure faces -Y.
    corners = [bpy.data.objects[BODY].matrix_world @ corner.co for corner in bpy.data.objects[BODY].data.vertices]
    (near, far), (low, high) = ((min(corner[axis] for corner in corners), max(corner[axis] for corner in corners)) for axis in (1, 2))
    middle = Vector((0, (near + far) / 2, (low + high) / 2))
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.type, camera.data.sensor_fit, camera.data.ortho_scale = "ORTHO", "VERTICAL", (high - low) * ROOM
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = SUN["strength"], SUN["softness"], SUN["colour"]
    for thing in (camera, sun):
        scene.collection.objects.link(thing)
    scene.camera = camera
    scene.world = bpy.data.worlds.new("sky")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"].inputs
    sky[0].default_value, sky[1].default_value = SKY["colour"], SKY["strength"]
    scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = "CYCLES", SAMPLES, True
    scene.render.film_transparent, scene.view_settings.view_transform = True, "Standard"
    scene.render.resolution_x, scene.render.resolution_y = VIEW
    for side in SIDES:
        toward = Vector((side.toward[0], -side.toward[2], side.toward[1]))
        camera.location = middle + toward * FAR
        camera.rotation_euler = (-toward).to_track_quat("-Z", "Y").to_euler()
        # From above and a little to one side, wherever the figure is seen from.
        light = -toward + Vector((0, 0, -0.9)) - 0.45 * toward.cross(Vector((0, 0, 1)))
        sun.rotation_euler = light.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(folder / f"{side.name}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    print(json.dumps(draw_guide(Path(sys.argv[1]), Path(sys.argv[2]))))
