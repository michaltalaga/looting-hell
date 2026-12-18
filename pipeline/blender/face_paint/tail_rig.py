# Rigs a painted lizard body with a tail and moves the tail by itself in any clip.
#   1. Tail bones: a chain from the pelvis along the tail's middle line (found from the tail's own vertices).
#   2. Skinning: every vertex takes the weights of the nearest vertex of MPFB's own skinned parts; the tail
#      takes the tail bones instead, by how far along the tail it is, blended into the hips at its root.
#   3. Motion: the tail is a chain of points pulled towards where it would be if it were stiff, with
#      momentum, damping and a slow sway, so it swings, lags and follows through in any clip (secondary
#      motion: nobody animates it by hand). Baked into each named clip as keys on the tail bones.
# Usage: python tail_rig.py <body.glb> <work dir> <out.glb> [clip,clip,... | all]
import json, math, os, sys
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree

args = [a for a in sys.argv[1:] if not a.endswith("tail_rig.py")]
src, work, out_glb = args[0], args[1], args[2]
clips = args[3].split(",") if len(args) > 3 and args[3] != "all" else None
SKIN = {"head", "eyes", "body", "body-under-shirt", "body-under-trousers", "body-under-boots"}
TAIL_BONES = 8
TAIL_START = 0.03          # metres behind the body's back where a vertex is wholly tail
TAIL_BLEND = 0.06          # metres over which the hips hand a vertex over to the tail
BINS = 24                  # slices the tail's middle line is found from
# Secondary motion, per step of 1/FPS s; each value runs from the tail's root to its tip.
FPS = 30
PULL = (0.30, 0.06)        # how hard each point is drawn towards the stiff tail's place
KEEP = (0.80, 0.92)        # how much of its speed a point keeps
SWAY = (0.0, 0.12)         # metres of slow side-to-side sway
SWAY_SECONDS = 2.4         # one sway, there and back
SWAY_DELAY = 0.35          # radians the sway runs behind from one point to the next
WARM_UP = 2                # times through a looping clip before keys are taken, so it loops settled
SETTLE = 60                # steps the tail hangs at the clip's first pose before a clip that doesn't loop
LOOP_POSE = 0.01           # metres: a clip loops when its last pose is this close to its first
SOLVE = 4                  # passes keeping the points their lengths apart
RADIUS_SPAN = 0.04         # metres along the tail over which its thickness at a joint is measured
TILT_FOLLOW = 0.7          # share of the hips' tilt that the tail follows, beyond the clip's usual tilt; it always turns with the hips' heading

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene
scene.render.fps = FPS
rig = next(o for o in scene.objects if o.type == "ARMATURE")
for o in [o for o in scene.objects if o.type == "MESH" and o.name not in SKIN]:
    bpy.data.objects.remove(o)
if rig.animation_data:
    rig.animation_data.action = None
    for t in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(t)
for pb in rig.pose.bones:
    pb.matrix_basis.identity()
bpy.context.view_layer.update()
with bpy.data.libraries.load(f"{work}/scene.blend") as (data_from, data_to):
    data_to.objects = ["painted"]
painted = data_to.objects[0]
scene.collection.objects.link(painted)
me = painted.data

# Where the body's back is at each height, from MPFB's own parts (no tail there).
depsgraph = bpy.context.evaluated_depsgraph_get()
source = []   # (world position, {group: weight})
for obj in [o for o in scene.objects if o.type == "MESH" and o.name in SKIN]:
    ev = obj.evaluated_get(depsgraph)
    em = ev.to_mesh()
    names = {g.index: g.name for g in obj.vertex_groups}
    for v in em.vertices:
        source.append((ev.matrix_world @ v.co, {names[g.group]: g.weight for g in v.groups if g.group in names and g.weight > 0.001}))
    ev.to_mesh_clear()
back = max(p.y for p, _ in source)
tree = KDTree(len(source))
for i, (p, _) in enumerate(source):
    tree.insert(p, i)
tree.balance()

# The tail's middle line: its vertices beyond the back, sliced along its length (it only ever runs backwards).
co = np.array([v.co[:] for v in me.vertices])
tail_mask = co[:, 1] > back + TAIL_START
ys = co[tail_mask, 1]
edges = np.linspace(back, ys.max(), BINS + 1)
line = []
for a, b in zip(edges[:-1], edges[1:]):
    inside = tail_mask & (co[:, 1] >= a) & (co[:, 1] < b) if a > back else (co[:, 1] >= back) & (co[:, 1] < b) & (np.abs(co[:, 0]) < 0.12)
    if inside.any():
        line.append(co[inside].mean(0))
line.append(co[tail_mask][np.argmax(co[tail_mask, 1])])
line = np.array(line)
lengths = np.linalg.norm(np.diff(line, axis=0), axis=1)
along = np.concatenate([[0], np.cumsum(lengths)])
total = along[-1]


def point_at(s):
    return Vector(np.array([np.interp(s, along, line[:, k]) for k in range(3)]))


joints = [point_at(total * i / TAIL_BONES) for i in range(TAIL_BONES + 1)]
names = [f"tail_{i + 1:02d}" for i in range(TAIL_BONES)]

# Tail bones in the rig, a chain from the pelvis.
bpy.context.view_layer.objects.active = rig
for o in scene.objects:
    o.select_set(o is rig)
bpy.ops.object.mode_set(mode="EDIT")
inverse = rig.matrix_world.inverted()
parent = rig.data.edit_bones["pelvis"]
for i, name in enumerate(names):
    bone = rig.data.edit_bones.new(name)
    bone.head, bone.tail = inverse @ joints[i], inverse @ joints[i + 1]
    bone.roll = 0
    bone.parent = parent
    bone.use_connect = i > 0
    parent = bone
bpy.ops.object.mode_set(mode="OBJECT")

# Skinning. The painted mesh comes with the weights its parts had before they were joined and reshaped (the tail
# copies the lower back's), so they all go: every weight below is set here.
painted.vertex_groups.clear()
groups = {}
thickness = []   # (metres along the tail, metres from its middle line) of the tail's own vertices


def group(name):
    if name not in groups:
        groups[name] = painted.vertex_groups.new(name=name)
    return groups[name]


def project_on_line(p):
    """How far along the tail the point is, and how far from its middle line (metres)."""
    best, best_d = 0.0, 1e9
    for i in range(len(line) - 1):
        a, b = line[i], line[i + 1]
        t = np.clip(np.dot(p - a, b - a) / max(np.dot(b - a, b - a), 1e-9), 0, 1)
        d = np.linalg.norm(a + t * (b - a) - p)
        if d < best_d:
            best, best_d = along[i] + t * lengths[i], d
    return best, best_d


for v in me.vertices:
    p = np.array(v.co[:])
    tail = min(1.0, max(0.0, (p[1] - back + TAIL_BLEND - TAIL_START) / TAIL_BLEND)) if p[1] > back - TAIL_BLEND else 0.0
    tail = tail * tail * (3 - 2 * tail)
    weights = {}
    if tail < 1:
        _, index, _ = tree.find(v.co)
        own = source[index][1]
        norm = sum(own.values()) or 1
        for n, w in own.items():
            weights[n] = weights.get(n, 0) + w / norm * (1 - tail)
    if tail > 0:
        s_along, s_off = project_on_line(p)
        if tail >= 1:
            thickness.append((s_along, s_off))
        u = s_along / total * TAIL_BONES - 0.5
        i = int(math.floor(u))
        f = u - i
        for k, w in ((i, 1 - f), (i + 1, f)):
            k = min(max(k, 0), TAIL_BONES - 1)
            weights[names[k]] = weights.get(names[k], 0) + w * tail
    for n, w in weights.items():
        if w > 0.001:
            group(n).add([v.index], w, "REPLACE")
# The tail lies on the ground, never in it: how thick it is at each joint, and where the ground is.
thickness = np.array(thickness)
radius = []
for i in range(TAIL_BONES + 1):
    near = np.abs(thickness[:, 0] - total * i / TAIL_BONES) < RADIUS_SPAN
    radius.append(float(np.percentile(thickness[near, 1], 90)) if near.any() else 0.0)
standing = float(co[~tail_mask, 2].min())   # where the feet are at rest
floors = {}


def floor_at(frame):
    """The ground under the fighter: its feet when it stands, its lowest point once it lies or kneels lower
    (the clips' floor isn't level: a lying body sinks 8 cm below the standing feet)."""
    if frame not in floors:
        go_to(frame)
        ev = painted.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = ev.to_mesh()
        now = np.empty(len(m.vertices) * 3)
        m.vertices.foreach_get("co", now)
        ev.to_mesh_clear()
        now = now.reshape(-1, 3) @ np.array(ev.matrix_world.to_3x3()).T + np.array(ev.matrix_world.translation)
        floors[frame] = min(standing, float(now[~tail_mask, 2].min()))
    return floors[frame]


painted.parent = rig
painted.matrix_parent_inverse = rig.matrix_world.inverted()
mod = painted.modifiers.new("rig", "ARMATURE")
mod.object = rig

# Material: the painted texture.
mat = bpy.data.materials.new("lizardman")
mat.use_nodes = True
nt = mat.node_tree
img = nt.nodes.new("ShaderNodeTexImage")
img.image = bpy.data.images.load(f"{work}/texture.png")
nt.links.new(img.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
me.materials.clear()
me.materials.append(mat)
for o in [o for o in scene.objects if o.type == "MESH" and o is not painted]:
    bpy.data.objects.remove(o)


def lerp(pair, t):
    return pair[0] + (pair[1] - pair[0]) * t


def go_to(time):
    """Clips end between frames (22.4), so time is a frame with its fraction."""
    scene.frame_set(int(math.floor(time)), subframe=time - math.floor(time))


def pose(time):
    go_to(time)
    return [(rig.matrix_world @ pb.matrix).translation.copy() for pb in rig.pose.bones if not pb.name.startswith("tail_")]


def loops(start, end):
    return max((a - b).length for a, b in zip(pose(start), pose(end))) < LOOP_POSE


def hips_turn(frame, rest_hips):
    """How far the hips are turned from their rest, in the world's axes."""
    go_to(frame)
    now = (rig.matrix_world @ rig.pose.bones["pelvis"].matrix).to_3x3().normalized()
    return (now @ rest_hips.to_3x3().normalized().inverted()).to_quaternion()


def split_turn(q):
    """A turn split into its heading (round the upright axis) and the tilt left over: q = tilt @ heading."""
    heading = Quaternion((q.w, 0, 0, q.z))
    heading = heading.normalized() if heading.magnitude > 1e-6 else Quaternion()
    return heading, q @ heading.inverted()


def average(turns):
    total = Quaternion((0, 0, 0, 0))
    for q in turns:
        total = total + (q if q.dot(turns[0]) >= 0 else -q)
    return total.normalized()


def bake_tail(clip):
    """Secondary motion for the tail through one clip, keyed on the tail bones."""
    action = bpy.data.actions[clip]
    rig.animation_data_create()
    rig.animation_data.action = action
    if getattr(rig.animation_data, "action_slot", 1) is None and action.slots:
        rig.animation_data.action_slot = action.slots[0]
    start, end = action.frame_range
    steps = max(1, round(end - start))
    frames = [start + (end - start) * k / steps for k in range(steps + 1)]
    pelvis = rig.pose.bones["pelvis"]
    for name in names:
        rig.pose.bones[name].rotation_mode = "QUATERNION"
        rig.pose.bones[name].rotation_quaternion = Quaternion()
    rest_hips = rig.matrix_world @ pelvis.bone.matrix_local
    root = rest_hips.inverted() @ joints[0]                # where the tail grows from, in the hips' own space
    seg = [(joints[i + 1] - joints[i]).length for i in range(TAIL_BONES)]
    pts = [j.copy() for j in joints]
    prev = [j.copy() for j in joints]
    keys = {}
    looping = loops(start, end)
    floors.clear()
    # Clips tilt the hips their own way (Quaternius's walk leans them 30 degrees from MPFB's rest), so the tail
    # follows only the tilt beyond the clip's usual one: its average over a loop, its first pose otherwise.
    tilts = [split_turn(hips_turn(frame, rest_hips))[1] for frame in (frames if looping else frames[:1])]
    usual = average(tilts)
    # A looping clip sways a whole number of times per loop, so its last frame meets its first.
    sway_steps = SWAY_SECONDS * FPS
    if looping:
        sway_steps = steps / max(1, round(steps / sway_steps))
    laps = [frames[:-1]] * WARM_UP + [frames] if looping else [[start] * SETTLE, frames]
    tick = 0
    for lap, lap_frames in enumerate(laps):
        for frame in lap_frames:
            go_to(frame)
            ground = floor_at(frame)
            heading, tilt = split_turn(hips_turn(frame, rest_hips))
            carry = (Quaternion().slerp(tilt @ usual.inverted(), TILT_FOLLOW) @ heading).to_matrix()
            base = rig.matrix_world @ pelvis.matrix @ root
            side = carry @ Vector((1, 0, 0))
            tick += 1
            for i in range(1, TAIL_BONES + 1):
                t = i / TAIL_BONES
                sway = math.sin(2 * math.pi * tick / sway_steps - SWAY_DELAY * i) * lerp(SWAY, t)
                target = base + carry @ (joints[i] - joints[0]) + side * sway
                velocity = (pts[i] - prev[i]) * lerp(KEEP, t)
                prev[i] = pts[i].copy()
                pts[i] = pts[i] + velocity + (target - pts[i]) * lerp(PULL, t)
            pts[0] = base
            for _ in range(SOLVE):
                for i in range(1, TAIL_BONES + 1):
                    d = pts[i] - pts[i - 1]
                    pts[i] = pts[i - 1] + d.normalized() * seg[i - 1]
                    pts[i].z = max(pts[i].z, ground + radius[i])
            if lap == len(laps) - 1:
                keys[frame] = [p.copy() for p in pts]
    # Turn the points into bone rotations, bone by bone from the root.
    for frame in frames:
        go_to(frame)
        for name in names:
            rig.pose.bones[name].matrix_basis.identity()   # nothing but the keyed turn, so no scale creeps in
        bpy.context.view_layer.update()
        for i, name in enumerate(names):
            pb = rig.pose.bones[name]
            # The turn that points the bone at the next point, as a turn in the bone's own space.
            bone = (rig.matrix_world @ pb.matrix).to_3x3().normalized()
            now = bone @ Vector((0, 1, 0))
            want = (keys[frame][i + 1] - keys[frame][i]).normalized()
            turn = now.rotation_difference(want).to_matrix()
            pb.rotation_quaternion = (bone.inverted() @ turn @ bone).to_quaternion()
            bpy.context.view_layer.update()
            pb.keyframe_insert("rotation_quaternion", frame=frame)
    action.use_fake_user = True   # kept in the saved .blend though no object plays it
    return {"frames": [start, end], "loops": looping}


ranges = {clip: bake_tail(clip) for clip in (clips or sorted(a.name for a in bpy.data.actions))}
json.dump({"bones": names, "clips": ranges}, open(f"{work}/tail.json", "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=f"{work}/rigged.blend")
for o in scene.objects:
    o.select_set(o in (rig, painted))
bpy.ops.export_scene.gltf(filepath=out_glb, use_selection=True, export_animations=True, export_image_format="JPEG", export_jpeg_quality=90)
print("TAIL DONE")
