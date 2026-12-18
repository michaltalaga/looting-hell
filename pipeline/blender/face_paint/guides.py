# Renders each view of the (shaped) head for FLUX and for the fit check:
#   guide-<view>.png    plain clay on light grey, what FLUX repaints;
#   figure-<view>.png   where the head, neck and shoulders are (alpha);
#   focus-<view>.png    where the painted mesh alone is (alpha): the part whose features count;
#   features-<view>.png the surface's direction as colour, whose edges mark eyes, nose, mouth and ears.
# Usage: python guides.py <out dir>
import json, math, sys
import bpy
import mathutils

out = [a for a in sys.argv[1:] if not a.endswith("guides.py")][0]
bpy.ops.wm.open_mainfile(filepath=f"{out}/scene.blend")
scene = bpy.context.scene
info = json.load(open(f"{out}/views.json"))
scene.render.resolution_x = scene.render.resolution_y = info["guide"]
FIGURE = set(info["figure"])
CLAY = (0.8, 0.78, 0.75, 1)
SAMPLES = 32

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.render.resolution_x = scene.render.resolution_y = info["guide"]
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.12, 0.12, 0.12, 1)

key = bpy.data.objects.new("key", bpy.data.lights.new("key", "AREA"))
key.data.energy, key.data.size = 12, 1.0  # for a head; scaled with the frame's size squared
fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA"))
fill.data.energy, fill.data.size = 4, 1.5
for light in (key, fill):
    scene.collection.objects.link(light)


def material(name, build):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    build(mat.node_tree)
    return mat


def clay_nodes(nt):
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = CLAY
    bsdf.inputs["Roughness"].default_value = 0.9


def normal_nodes(nt):
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    half = nt.nodes.new("ShaderNodeVectorMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = (0.5, 0.5, 0.5)
    half.inputs[2].default_value = (0.5, 0.5, 0.5)
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(geo.outputs["Normal"], half.inputs[0])
    nt.links.new(half.outputs[0], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], nt.nodes["Material Output"].inputs["Surface"])


clay = material("clay", clay_nodes)
normals = material("normals", normal_nodes)
for name in FIGURE:
    obj = bpy.data.objects[name]
    obj.data.materials.clear()
    obj.data.materials.append(clay)


def show(names, mat):
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o.name not in names
            if o.name in names:
                o.data.materials[0] = mat


def place_lights(cam):
    """Key from above the camera's left, fill from its right: the same light in every view."""
    m = cam.matrix_world
    right, up, fwd = m.col[0].xyz, m.col[1].xyz, -m.col[2].xyz
    centre = mathutils.Vector(info["cameras"][scene.camera.name[4:]]["centre"])
    scale = info["cameras"][scene.camera.name[4:]]["scale"] / 0.27
    for light, (r, u) in ((key, (-0.8, 0.8)), (fill, (1.0, -0.1))):
        light.location = centre - fwd * 1.2 * scale + (right * r + up * u) * scale
        light.rotation_euler = (centre - light.location).to_track_quat("-Z", "Y").to_euler()


def render(path, samples):
    scene.cycles.samples = samples
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


for view in info["cameras"]:
    scene.camera = bpy.data.objects[f"cam-{view}"]
    grow = (info["cameras"][view]["scale"] / 0.27) ** 2
    key.data.energy, fill.data.energy = 12 * grow, 4 * grow
    place_lights(scene.camera)
    show(FIGURE, clay)
    render(f"{out}/guide-{view}.png", SAMPLES)
    render(f"{out}/figure-{view}.png", 1)
    show({"painted"}, clay)
    render(f"{out}/focus-{view}.png", 1)
    show(FIGURE, normals)
    render(f"{out}/features-{view}.png", 4)
print("GUIDES DONE")
