# Side experiment: before/after renders of the fighter's head from several angles, lit as the
# editor's previews are (render_preview.py: key and fill suns, the editor's dark brown ground).
# Usage: python renders.py <out dir> <texture.png or "before"> <out prefix> [head|body] [turntable frames]
import json, math, os, sys
import bpy
from mathutils import Vector

args = [a for a in sys.argv[1:] if not a.endswith("renders.py")]
out, texture, prefix = args[0], args[1], args[2]
FRAMING = args[3] if len(args) > 3 else "head"
FRAMES = int(args[4]) if len(args) > 4 else 0  # a turntable of this many frames instead of the fixed angles
bpy.ops.wm.open_mainfile(filepath=f"{out}/scene.blend")
scene = bpy.context.scene
info = json.load(open(f"{out}/views.json"))
TURNS = [0, 35, 90, 150, 180]  # degrees round to the fighter's left (towards +X)
PIXELS = 512
if FRAMES:
    TURNS = [round(360 * i / FRAMES) for i in range(FRAMES)]
    PIXELS = 320 if FRAMING == "head" else 420
LENS = math.radians(30)

for name in [o.name for o in scene.objects if o.type in {"LIGHT", "CAMERA"}]:
    bpy.data.objects.remove(bpy.data.objects[name])
paint = bpy.data.objects["painted"]
after = texture != "before"
# What the figure wears is shown as it is, unless the work folder names what to show (show.json).
shown = set(json.load(open(f"{out}/show.json"))) if os.path.exists(f"{out}/show.json") else None
replaced = set(info["replaces"])
for o in scene.objects:
    if o.type == "MESH":
        dressed = o.name not in replaced | {"Icosphere", "painted", "stump"} and not o.name.startswith("far-")
        skin = o.name == "painted" if after else o.name in replaced
        o.hide_render = not (skin or (dressed and (shown is None or o.name in shown)))


def linear(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


if after:
    mat = bpy.data.materials.new("painted")
    mat.use_nodes = True
    nt = mat.node_tree
    img = nt.nodes.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(texture)
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "paint"
    nt.links.new(uv.outputs[0], img.inputs[0])
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    nt.links.new(img.outputs[0], bsdf.inputs["Base Color"])
    paint.data.materials.clear()
    paint.data.materials.append(mat)
    # The body's skin takes the painted neck's colour, so the seam doesn't show.
    neck = json.load(open(texture + ".json"))["neck"]
    if neck:
        skin = bpy.data.objects["body"].data.materials[0]
        b = skin.node_tree.nodes["Principled BSDF"]
        tex = next((n for n in skin.node_tree.nodes if n.type == "TEX_IMAGE"), None)
        for link in list(b.inputs["Base Color"].links):
            skin.node_tree.links.remove(link)
        b.inputs["Base Color"].default_value = (*linear(neck), 1)

frame = info["frames"].get(FRAMING, info["frames"]["head"])
lo, hi = Vector(frame["lo"]), Vector(frame["hi"])
if FRAMING == "body":
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2))
    size = max(hi.z - lo.z, hi.y - lo.y, hi.x - lo.x) * 1.1
else:
    centre = (lo + hi) / 2 + Vector((0, 0, -0.03))
    size = (hi.z - lo.z) * 1.6
distance = size / 2 / math.tan(LENS / 2)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.angle = LENS
scene.collection.objects.link(cam)
scene.camera = cam
for name, strength, rot in (("key", 3.0, (math.radians(50), 0, math.radians(30))), ("fill", 0.6, (math.radians(70), 0, math.radians(-120)))):
    light = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    light.data.energy = strength
    light.rotation_euler = rot
    scene.collection.objects.link(light)
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.09, 0.07, 0.055, 1)
scene.render.engine = "CYCLES"
scene.cycles.samples = 12 if FRAMES else 24
scene.render.film_transparent = False
scene.render.resolution_x = scene.render.resolution_y = PIXELS
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.use_freestyle = False
for turn in TURNS:
    t = math.radians(turn)
    cam.location = centre + Vector((math.sin(t), -math.cos(t), 0.12)) * distance
    cam.data.clip_end = distance * 3
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = f"{prefix}-{turn:03d}.png"
    bpy.ops.render.render(write_still=True)
print("RENDERS DONE")
