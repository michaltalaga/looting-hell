"""Clips written as key poses. Rotations are given about armature axes, as if the bone were at rest.

The character faces -Y; +X is its left; +Z is up.
"""
import bpy
from mathutils import Quaternion, Vector

import blib

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
FPS = 30
ARM_DOWN = 40
FINGERS = ("index", "middle", "ring", "pinky")
REST_PELVIS = 0.874  # pelvis height of the reference body, which the offsets below are tuned for


def fwd(deg: float):
    """Swing a downward-pointing limb forward."""
    return (X, -deg)


def back(deg: float):
    return (X, deg)


def stance(grip: bool = True, elbow_r: float = 35, arm_r: float = 10) -> dict:
    pose = {
        "upperarm_l": [(Y, ARM_DOWN - 4)],
        "upperarm_r": [(Y, -ARM_DOWN + 6), fwd(arm_r)],
        "lowerarm_l": [fwd(12)],
        "lowerarm_r": [fwd(elbow_r)],
    }
    curl_r = 75 if grip else 20
    for finger in FINGERS:
        for joint in (1, 2, 3):
            pose[f"{finger}_0{joint}_r"] = [("local", curl_r)]
            pose[f"{finger}_0{joint}_l"] = [("local", 20)]
    pose["thumb_02_r"] = [("local", 40 if grip else 10)]
    pose["thumb_03_r"] = [("local", 30 if grip else 10)]
    return pose


def merged(*poses: dict) -> dict:
    out: dict = {}
    for pose in poses:
        for bone, rotations in pose.items():
            out[bone] = out.get(bone, []) + rotations
    return out


def idle(t: float) -> dict:
    """t runs 0..1 over the loop."""
    import math
    breath = math.sin(t * 2 * math.pi)
    return merged(stance(), {
        "spine_03": [(X, 1.5 * breath)],
        "neck_01": [(Z, 4 * math.sin(t * 2 * math.pi + 1))],
        "upperarm_l": [fwd(2 * breath)],
        "pelvis": [(Y, 1.5 * breath)],
    }), {"pelvis": Vector((0, 0, -0.004 * (1 - breath)))}


def walk_pose(phase: int) -> tuple[dict, dict]:
    """Four key poses of a step cycle; 2 and 3 mirror 0 and 1."""
    lead, trail = ("l", "r") if phase in (0, 1) else ("r", "l")
    contact = phase in (0, 2)
    if contact:
        legs = {
            f"thigh_{lead}": [fwd(24)], f"calf_{lead}": [back(4)], f"foot_{lead}": [(X, -8)],
            f"thigh_{trail}": [back(16)], f"calf_{trail}": [back(18)], f"foot_{trail}": [(X, 14)],
        }
        drop = -0.035
    else:
        legs = {
            f"thigh_{lead}": [back(4)], f"calf_{lead}": [back(6)],
            f"thigh_{trail}": [fwd(18)], f"calf_{trail}": [back(55)], f"foot_{trail}": [(X, 10)],
        }
        drop = 0.0
    swing = 14 if contact else 0
    arm_l = -swing if lead == "l" else swing
    pose = merged(stance(arm_r=10 + (swing / 2 if lead == "l" else -swing / 2)), legs, {
        "upperarm_l": [fwd(-arm_l)],
        "spine_02": [(Z, 5 if lead == "r" and contact else -5 if contact else 0)],
        "spine_01": [(X, 4)],
        "pelvis": [(Z, -4 if lead == "r" and contact else 4 if contact else 0)],
    })
    return pose, {"pelvis": Vector((0, 0, drop))}


def attack(step: str) -> tuple[dict, dict]:
    if step == "ready":
        return stance(), {}
    if step == "windup":
        return merged(stance(elbow_r=95), {
            "upperarm_r": [fwd(115)],
            "spine_02": [(Z, -18)], "spine_03": [(X, -6)],
            "thigh_r": [back(8)],
        }), {}
    if step == "strike":
        return merged(stance(elbow_r=8), {
            "upperarm_r": [fwd(40)],
            "spine_02": [(Z, 16)], "spine_01": [(X, 14)],
            "thigh_l": [fwd(22)], "calf_l": [back(18)], "thigh_r": [back(14)], "calf_r": [back(10)],
        }), {"pelvis": Vector((0, -0.08, -0.05))}
    return stance(), {}


def death(step: str) -> tuple[dict, dict]:
    if step == "hit":
        return merged(stance(grip=False), {"spine_03": [(X, -16)], "neck_01": [(X, -20)], "upperarm_l": [(Y, 25)]}), {"pelvis": Vector((0, 0.04, 0))}
    if step == "buckle":
        return merged(stance(grip=False, elbow_r=20), {
            "thigh_l": [fwd(70)], "calf_l": [back(110)], "thigh_r": [fwd(60)], "calf_r": [back(100)],
            "spine_01": [(X, 25)], "neck_01": [(X, 25)], "foot_l": [(X, 30)], "foot_r": [(X, 30)],
        }), {"pelvis": Vector((0, 0.08, -0.38))}
    if step == "down":
        return merged(stance(grip=False, elbow_r=5, arm_r=-30), {
            "Root": [(X, -84)],
            "thigh_l": [fwd(25)], "calf_l": [back(30)], "thigh_r": [fwd(10)], "calf_r": [back(10)],
            "upperarm_l": [(Y, 30)], "spine_03": [(X, -8)], "neck_01": [(Z, 25)],
        }), {"pelvis": Vector((0, 0, -0.1))}
    return stance(), {}


def clips() -> dict[str, list[tuple[int, tuple[dict, dict]]]]:
    loop_idle = [(f, idle(f / 60)) for f in (0, 15, 30, 45, 60)]
    loop_walk = [(0, walk_pose(0)), (8, walk_pose(1)), (16, walk_pose(2)), (24, walk_pose(3)), (32, walk_pose(0))]
    swing = [(0, attack("ready")), (12, attack("windup")), (18, attack("strike")), (26, attack("strike")), (40, attack("ready"))]
    fall = [(0, (stance(), {})), (5, death("hit")), (18, death("buckle")), (34, death("down")), (45, death("down"))]
    return {"idle": loop_idle, "walk": loop_walk, "attack": swing, "death": fall}


def rotation_for(bone: bpy.types.Bone, rotations: list) -> Quaternion:
    total = Quaternion()
    for axis, deg in rotations:
        if axis == "local":
            import math
            step = Quaternion(X, math.radians(deg))
        else:
            step = blib.armature_space_rotation(bone, axis, deg)
        total = step @ total
    return total


def key_pose(rig: bpy.types.Object, frame: int, pose: dict, offsets: dict, scale: float, bones: set[str]) -> None:
    for name in bones:
        pbone = rig.pose.bones[name]
        pbone.rotation_mode = "QUATERNION"
        pbone.rotation_quaternion = rotation_for(pbone.bone, pose.get(name, []))
        offset = offsets.get(name, Vector())
        rest = pbone.bone.matrix_local.to_quaternion()
        pbone.location = rest.inverted() @ (offset * scale)
        pbone.keyframe_insert("rotation_quaternion", frame=frame)
        pbone.keyframe_insert("location", frame=frame)


def add_clips(rig: bpy.types.Object) -> None:
    bpy.context.scene.render.fps = FPS
    scale = rig.data.bones["pelvis"].head_local.z / REST_PELVIS
    rig.animation_data_create()
    for name, keys in clips().items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        bones = set()
        for _, (pose, offsets) in keys:
            bones |= set(pose) | set(offsets)
        bones |= {"pelvis", "Root"}
        for frame, (pose, offsets) in keys:
            key_pose(rig, frame, pose, offsets, scale, {b for b in bones if b in rig.pose.bones})
    rig.animation_data.action = None
    for pbone in rig.pose.bones:
        pbone.rotation_quaternion = Quaternion()
        pbone.location = Vector()
