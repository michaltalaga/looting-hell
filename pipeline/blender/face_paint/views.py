# Prepares a fighter for painting: makes the mesh to paint ("painted") in the rest pose, shaped as its
# species (shapes.py), with its own UV; bakes its position and normal into UV space, and how well each
# view sees every texel (a sun from that view: facing, and not hidden); places each view's camera.
# Saves the scene for the next steps.
#   mode head: the head and eyes only; the body keeps its own skin.
#   mode body: the head, eyes and all bare skin in one piece, with what the species grows (a tail).
# Usage: python views.py <fighter.glb> <out dir> [shape] [head|body]
import json, math, os, sys
import bpy  # must load before bmesh
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import SHAPES  # noqa: E402

args = [a for a in sys.argv[1:] if not a.endswith("views.py")]
src, out = args[0], args[1]
shape = SHAPES[args[2] if len(args) > 2 else "human"]
mode = args[3] if len(args) > 3 else "head"
os.makedirs(out, exist_ok=True)
TEX = {"head": 1024, "body": 2048}[mode]
GUIDE = 1024
SKIN = ["body", "body-under-shirt", "body-under-trousers", "body-under-boots"]
HEAD_UV_SCALE = 2.0      # in body mode, how much bigger the head's islands are packed than the rest's
MARGIN = {"head": 1.25, "body": 1.08}   # room round each frame's subject
TURNS = {"front": 0.0, "left": math.pi / 2, "right": -math.pi / 2, "back": math.pi}   # glTF's front faces -Y
WELD = 1e-4

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for rig in [o for o in bpy.data.objects if o.type == "ARMATURE"]:
    if rig.animation_data:
        rig.animation_data.action = None
        for t in list(rig.animation_data.nla_tracks):
            rig.animation_data.nla_tracks.remove(t)
    shapes = {b.custom_shape for b in rig.pose.bones if b.custom_shape}
    for b in rig.pose.bones:
        b.custom_shape = None
        b.matrix_basis.identity()
    for s in shapes:
        bpy.data.objects.remove(s, do_unlink=True)
bpy.context.view_layer.update()
scene = bpy.context.scene
objs = {o.name: o for o in scene.objects}
rig = next(o for o in objs.values() if o.type == "ARMATURE")
bones = {b.name: rig.matrix_world @ b.head for b in rig.pose.bones}


def baked_mesh(names):
    """One bmesh, in world space and the rest pose, joined from the named parts, with MPFB's own UV."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    for n in names:
        ev = objs[n].evaluated_get(depsgraph)
        me = ev.to_mesh()
        me.transform(ev.matrix_world)
        bm.from_mesh(me)
        ev.to_mesh_clear()
    # The glTF splits vertices wherever a corner's colour differs: weld them back.
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=WELD)
    return bm


def to_mesh(bm, name):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    return me


# The head: MPFB's head UV (the game tiles it four times for its skin texture), the eyes flat from the front
# with each eyeball's back half beside it, then shaped as the species.
head_bm = baked_mesh(["head"])
head_count = len(head_bm.verts)
head_bm.free()
bm = baked_mesh(["head", "eyes"])
uv = bm.loops.layers.uv.verify()
head_faces = set(range(len(objs["head"].data.polygons)))
bm.faces.index_update()
for face in bm.faces:
    for loop in face.loops:
        if face.index in head_faces:
            loop[uv].uv = loop[uv].uv / 4.0 * (HEAD_UV_SCALE if mode == "body" else 1.0)
        else:
            behind = face.normal.y > 0
            loop[uv].uv = (loop.vert.co.x * 3 + (1.0 if behind else 0.0), loop.vert.co.z * 3)
head_me = to_mesh(bm, "head-shaped")
bm.free()
shape["head"](head_me, head_count)
head_points = [v.co.copy() for v in head_me.vertices[:head_count]]

grown = set()
if mode == "body":
    bm = bmesh.new()
    bm.from_mesh(head_me)
    skin = baked_mesh([n for n in SKIN if n in objs])
    skin_uv = skin.loops.layers.uv.verify()
    for face in skin.faces:
        for loop in face.loops:
            loop[skin_uv].uv = loop[skin_uv].uv / 4.0
    skin_me = to_mesh(skin, "skin")
    skin.free()
    bm.from_mesh(skin_me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=WELD)
    before = set(bm.faces)
    shape["body"](bm, bones)
    grown = set(bm.faces) - before
    for f in bm.faces:
        f.material_index = 1 if f in grown else 0
    me = to_mesh(bm, "painted")
    bm.free()
else:
    me = head_me
    me.name = "painted"
painted = bpy.data.objects.new("painted", me)
scene.collection.objects.link(painted)
for p in me.polygons:
    p.use_smooth = True
me.uv_layers[0].name = "paint"

# UV for what the species grew (its own islands), then everything packed to fill the picture.
bpy.context.view_layer.objects.active = painted
for o in scene.objects:
    o.select_set(o is painted)
bpy.ops.object.mode_set(mode="EDIT")
if grown:
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in me.polygons:
        p.select = p.material_index == 1
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=0.01, scale_to_bounds=False)
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
bpy.ops.object.mode_set(mode="OBJECT")


def bounds(points):
    return Vector([min(c[i] for c in points) for i in range(3)]), Vector([max(c[i] for c in points) for i in range(3)])


frames = {"head": bounds(head_points)}
if mode == "body":
    frames["body"] = bounds([v.co for v in me.vertices])

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.render.bake.margin = 6
scene.world = bpy.data.worlds.new("w")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)
mat = bpy.data.materials.new("bake")
mat.use_nodes = True
nt = mat.node_tree
me.materials.clear()
me.materials.append(mat)
for p in me.polygons:
    p.material_index = 0


def bake_target(name):
    img = bpy.data.images.new(name, TEX, TEX, float_buffer=True)
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    nt.nodes.active = node
    return img, node


def save_array(img, name):
    """Pixels as a NumPy array, top row first, as pictures are stored."""
    a = np.empty(TEX * TEX * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    np.save(f"{out}/{name}.npy", a.reshape(TEX, TEX, 4)[::-1, :, :3].copy())


def bake_geometry(output, name):
    """Position or normal into UV space, through an emission shader."""
    bsdf = nt.nodes["Principled BSDF"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(geo.outputs[output], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    img, node = bake_target(name)
    scene.cycles.samples = 1
    bpy.ops.object.bake(type="EMIT")
    save_array(img, name)
    for n in (node, emit, geo):
        nt.nodes.remove(n)
    nt.links.new(bsdf.outputs[0], nt.nodes["Material Output"].inputs["Surface"])


for o in scene.objects:
    if o.type == "MESH":
        o.hide_render = o is not painted
    o.select_set(o is painted)
bake_geometry("Position", "position")
bake_geometry("Normal", "normal")

bsdf = nt.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (1, 1, 1, 1)
bsdf.inputs["Roughness"].default_value = 1.0
painted.cycles.shadow_terminator_geometry_offset = 0.5
for side, turn in TURNS.items():
    sun = bpy.data.objects.new(f"sun-{side}", bpy.data.lights.new(f"sun-{side}", "SUN"))
    sun.data.energy, sun.data.angle = 1.0, 0.0
    scene.collection.objects.link(sun)
    sun.rotation_euler = (math.pi / 2, 0, turn)  # shines along the camera's view
    img, node = bake_target(f"see-{side}")
    scene.cycles.samples = 16
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT"})
    save_array(img, f"see-{side}")
    nt.nodes.remove(node)
    bpy.data.objects.remove(sun)

cameras = {}
for frame, (lo, hi) in frames.items():
    centre = (lo + hi) / 2
    size = max(hi - lo) * MARGIN[frame]
    for side, turn in TURNS.items():
        view = f"{frame}-{side}"
        cam = bpy.data.cameras.new(f"cam-{view}")
        cam.type = "ORTHO"
        cam.ortho_scale = size
        eye = bpy.data.objects.new(f"cam-{view}", cam)
        scene.collection.objects.link(eye)
        eye.rotation_euler = (math.pi / 2, 0, turn)
        eye.location = centre + Vector((math.sin(turn), -math.cos(turn), 0)) * (size + 2.0)
        cam.clip_end = (size + 2.0) * 2
        bpy.context.view_layer.update()
        m = eye.matrix_world
        cameras[view] = {"centre": list(centre), "scale": size, "right": list(m.col[0].xyz), "up": list(m.col[1].xyz),
                         "forward": list(-m.col[2].xyz), "see": f"see-{side}"}

replaces = ["head", "eyes"] + ([n for n in SKIN if n in objs] if mode == "body" else [])
figure = ["painted"] + ([] if mode == "body" else [n for n in ("body", "body-under-shirt") if n in objs])
json.dump({"mode": mode, "cameras": cameras, "tex": TEX, "guide": GUIDE, "rim": mode == "head",
           "frames": {k: {"lo": list(lo), "hi": list(hi)} for k, (lo, hi) in frames.items()},
           "lo": list(frames["head"][0]), "hi": list(frames["head"][1]), "replaces": replaces, "figure": figure},
          open(f"{out}/views.json", "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=f"{out}/scene.blend")
print("VIEWS DONE")
