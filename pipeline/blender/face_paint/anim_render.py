# Renders a rigged fighter playing one clip, lit as the editor's previews are.
# Usage: python anim_render.py <rigged.blend> <clip> <out prefix> <turn degrees> [pixels] [step]
import math, sys
import bpy
from mathutils import Vector

args = [a for a in sys.argv[1:] if not a.endswith("anim_render.py")]
blend, clip, prefix, turn = args[0], args[1], args[2], float(args[3])
PIXELS = int(args[4]) if len(args) > 4 else 420
STEP = int(args[5]) if len(args) > 5 else 1
LENS = math.radians(30)
bpy.ops.wm.open_mainfile(filepath=blend)
scene = bpy.context.scene
rig = next(o for o in scene.objects if o.type == "ARMATURE")
painted = bpy.data.objects["painted"]
action = bpy.data.actions[clip]
rig.animation_data.action = action
if getattr(rig.animation_data, "action_slot", 1) is None and action.slots:
    rig.animation_data.action_slot = action.slots[0]
start, end = int(action.frame_range[0]), int(action.frame_range[1])

scene.frame_set(start)
pts = [painted.matrix_world @ v.co for v in painted.data.vertices]
lo = Vector([min(p[k] for p in pts) for k in range(3)])
hi = Vector([max(p[k] for p in pts) for k in range(3)])
centre = (lo + hi) / 2
size = max(hi - lo) * 1.15
distance = size / 2 / math.tan(LENS / 2)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.angle = LENS
cam.data.clip_end = distance * 3
scene.collection.objects.link(cam)
scene.camera = cam
t = math.radians(turn)
cam.location = centre + Vector((math.sin(t), -math.cos(t), 0.25)) * distance
cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
for name, strength, rot in (("key", 3.0, (math.radians(50), 0, math.radians(30))), ("fill", 0.6, (math.radians(70), 0, math.radians(-120)))):
    light = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    light.data.energy = strength
    light.rotation_euler = rot
    scene.collection.objects.link(light)
# A floor to show the feet and tail tip against.
bpy.ops.mesh.primitive_plane_add(size=6, location=(centre.x, centre.y, lo.z))
floor = bpy.context.active_object
fm = bpy.data.materials.new("floor")
fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.13, 0.1, 1)
floor.data.materials.append(fm)
if not scene.world:
    scene.world = bpy.data.worlds.new("world")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.09, 0.07, 0.055, 1)
scene.render.engine = "CYCLES"
scene.cycles.samples = 10
scene.render.film_transparent = False
scene.render.resolution_x = scene.render.resolution_y = PIXELS
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
for frame in range(start, end, STEP):
    scene.frame_set(frame)
    scene.render.filepath = f"{prefix}-{frame:03d}.png"
    bpy.ops.render.render(write_still=True)
print("ANIM DONE", start, end)
