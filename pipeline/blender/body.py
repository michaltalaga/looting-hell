"""Build one body family member: an MPFB body, the game rig with sockets, and its part meshes."""
import os

import bpy
from mathutils import Vector

import blib
from mpfb import enable_mpfb

enable_mpfb()
from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties  # noqa: E402
from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402
from bl_ext.user_default.mpfb.services.locationservice import LocationService  # noqa: E402
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402

RIG = "game_engine"
TORSO = {"spine_01", "spine_02", "spine_03"}
SHIRT = TORSO | {"clavicle_l", "clavicle_r", "upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r", "pelvis", "neck_01"}
FEET = {"foot_l", "foot_r", "ball_l", "ball_r"}

# How far each layer sits off the skin, in metres.
SHIRT_OFFSET = 0.005
TROUSERS_OFFSET = 0.004
SKIRT_OFFSET = 0.012
PLATE_OFFSET = 0.018
BOOT_OFFSET = 0.008
BOOT_TOP = 0.22  # of the body's height
# Triangles each part keeps, as drawn near the camera: up close a fighter is about 500 pixels tall, its head 60.
NEAR_TRIANGLES = {
    "body": 4000,
    "head": 1200,
    "eyes": 160,
    "stump": 48,
    "shirt": 1400,
    "trousers": 700,
    "skirt": 300,
    "breastplate": 600,  # before it is given thickness, which doubles it
    "boots": 1000,
}
# Triangles each part's simple copy keeps: a fighter far off is a couple of hundred pixels tall at most.
FAR_TRIANGLES = {
    "body": 1000,
    "head": 300,
    "eyes": 40,
    "stump": 48,
    "shirt": 400,
    "trousers": 300,
    "skirt": 120,
    "breastplate": 200,
    "boots": 350,
}
# A part's simple copy is named after it with this in front.
FAR_PREFIX = "far-"


def make_human(build: dict) -> tuple[bpy.types.Object, bpy.types.Object]:
    human = HumanService.create_human()
    for key, value in build["macros"].items():
        HumanObjectProperties.set_value(key, value, entity_reference=human)
    TargetService.reapply_macro_details(human)
    root = LocationService.get_mpfb_data("targets")
    for path, weight in build.get("targets", {}).items():
        TargetService.load_target(human, os.path.join(root, path), weight=weight)
    rig = HumanService.add_builtin_rig(human, RIG)
    blib.set_active(human)
    if human.data.shape_keys:
        with bpy.context.temp_override(object=human, active_object=human):
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for mod in list(human.modifiers):
        if mod.type == "MASK":
            human.modifiers.remove(mod)
    return human, rig


def add_sockets(rig: bpy.types.Object) -> None:
    """Non-bending bones where rigid parts and weapons attach."""
    blib.set_active(rig)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = rig.data.edit_bones
    for side in ("l", "r"):
        hand = bones[f"hand_{side}"]
        index, pinky, middle = bones[f"index_01_{side}"], bones[f"pinky_01_{side}"], bones[f"middle_01_{side}"]
        knuckles = (index.head + pinky.head) / 2
        palm = (knuckles - hand.head)
        grip = hand.head + palm * 0.75
        # The handle runs through the fist from the little finger towards the thumb side.
        handle = (index.head - pinky.head).normalized()
        sock = bones.new(f"socket_hand_{side}")
        sock.head = grip
        sock.tail = grip + handle * 0.08
        sock.align_roll(-(middle.tail - middle.head).normalized().cross(handle))
        sock.parent = hand
        sock.use_deform = False
    head = bones["head"]
    sock = bones.new("socket_head")
    sock.head = head.head + (head.tail - head.head) * 0.55
    sock.tail = sock.head + Vector((0, 0, 0.08))
    sock.roll = 0
    sock.parent = head
    sock.use_deform = False
    spine = bones["spine_03"]
    sock = bones.new("socket_back")
    sock.head = spine.head + Vector((0, 0.12, 0.05))
    sock.tail = sock.head + Vector((0, 0, 0.08))
    sock.parent = spine
    sock.use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")


def dominant_bones(human: bpy.types.Object, bone_names: set[str]) -> list[str | None]:
    result = []
    for weights in blib.group_weights(human):
        bones = {k: w for k, w in weights.items() if k in bone_names}
        result.append(max(bones, key=bones.get) if bones else None)
    return result


def in_group(human: bpy.types.Object, group: str) -> list[bool]:
    return [group in w for w in blib.group_weights(human)]


def split_parts(human: bpy.types.Object, rig: bpy.types.Object, height: float) -> dict[str, bpy.types.Object]:
    bone_names = {b.name for b in rig.data.bones}
    owner = dominant_bones(human, bone_names)
    body = in_group(human, "body")
    eyes = [a or b for a, b in zip(in_group(human, "helper-l-eye"), in_group(human, "helper-r-eye"))]
    tights = in_group(human, "helper-tights")
    skirt = in_group(human, "helper-skirt")
    z = [v.co.z for v in human.data.vertices]
    hip = rig.data.bones["pelvis"].head_local.z
    knee = rig.data.bones["calf_l"].head_local.z

    def all_of(flags):
        return lambda vs: all(flags[i] for i in vs)

    def body_where(test):
        return lambda vs: all(body[i] for i in vs) and test(vs)

    def mostly(bones):
        return lambda vs: sum(owner[i] in bones for i in vs) * 2 > len(vs)

    is_head = mostly({"head"})
    recipes = {
        "body": body_where(lambda vs: not is_head(vs)),
        "head": body_where(is_head),
        "eyes": all_of(eyes),
        "trousers": lambda vs: all(tights[i] for i in vs) and max(z[i] for i in vs) < hip + 0.07,
        "skirt": lambda vs: all(skirt[i] for i in vs) and min(z[i] for i in vs) > knee + 0.04,
        "shirt": body_where(lambda vs: mostly(SHIRT)(vs) and min(z[i] for i in vs) > hip - 0.02),
        "breastplate": body_where(lambda vs: mostly(TORSO)(vs) and min(z[i] for i in vs) > hip + 0.03),
        "boots": body_where(lambda vs: mostly(FEET)(vs) or max(z[i] for i in vs) < height * BOOT_TOP),
    }
    parts = {name: blib.duplicate(human, name) for name in recipes}
    for name, keep in recipes.items():
        blib.keep_faces(parts[name], keep)
    offsets = {"shirt": SHIRT_OFFSET, "trousers": TROUSERS_OFFSET, "skirt": SKIRT_OFFSET, "breastplate": PLATE_OFFSET, "boots": BOOT_OFFSET}
    for name, distance in offsets.items():
        blib.inflate(parts[name], distance)
    parts["stump"] = make_stump(parts["body"], rig)
    bpy.data.objects.remove(human)
    return parts


def make_stump(body: bpy.types.Object, rig: bpy.types.Object) -> bpy.types.Object:
    """A cap over the neck hole, for headless fighters and under rigid heads."""
    import bmesh
    stump = blib.duplicate(body, "stump")
    neck_z = rig.data.bones["clavicle_l"].head_local.z
    bm = bmesh.new()
    bm.from_mesh(stump.data)
    edges = [e for e in bm.edges if e.is_boundary and min(v.co.z for v in e.verts) > neck_z]
    made = bmesh.ops.holes_fill(bm, edges=edges, sides=0)["faces"]
    keep = set(made)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(stump.data)
    bm.free()
    stump.vertex_groups.clear()
    group = stump.vertex_groups.new(name="neck_01")
    group.add(list(range(len(stump.data.vertices))), 1.0, "REPLACE")
    return stump


def finish(parts: dict[str, bpy.types.Object], most: dict[str, int]) -> None:
    for name, obj in parts.items():
        blib.decimate_to(obj, most[name])
        for poly in obj.data.polygons:
            poly.use_smooth = True
    plate = parts["breastplate"]
    solid = plate.modifiers.new("solidify", "SOLIDIFY")
    solid.thickness = 0.006
    solid.offset = -1
    while plate.modifiers[0] != solid:
        blib.set_active(plate)
        with bpy.context.temp_override(object=plate, active_object=plate):
            bpy.ops.object.modifier_move_up(modifier=solid.name)
    blib.apply_modifier(plate, solid.name)


def build(spec: dict) -> tuple[bpy.types.Object, dict[str, bpy.types.Object], dict[str, bpy.types.Object]]:
    """The rig, its parts, and each part's simple copy (by the same names), for fighters far from the camera."""
    human, rig = make_human(spec)
    height = human.dimensions.z
    add_sockets(rig)
    parts = split_parts(human, rig, height)
    far = {name: blib.duplicate(obj, FAR_PREFIX + name) for name, obj in parts.items()}
    finish(parts, NEAR_TRIANGLES)
    finish(far, FAR_TRIANGLES)
    rig.name = f"{spec['name']}.rig"
    return rig, parts, far
