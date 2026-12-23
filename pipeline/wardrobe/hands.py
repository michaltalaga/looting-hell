"""How a build's hands hold things: closed in every move, and what they hold lying in the hollow of the closed hand."""
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

from build import FINGERS

SIDES = ("l", "r")
CLOSED = "idle"
"""The move whose first moment has both hands closed."""
CURLED = ("thumb", *FINGERS)


def give_grips(armature: bpy.types.Object) -> None:
    """Moves each hand's socket from the middle of its palm to the hollow of the closed hand."""
    closed = closed_pose(armature)
    moves = {side: hollow(armature, side, closed) for side in SIDES}
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    for side, move in moves.items():
        socket = armature.data.edit_bones[f"socket_hand_{side}"]
        socket.head += move
        socket.tail += move
    bpy.ops.object.mode_set(mode="OBJECT")


def close_hands(armature: bpy.types.Object) -> None:
    """Keeps the fingers closed in all of the armature's moves: the library's open the hand that a swing leaves free."""
    closed = closed_pose(armature)
    for action in bpy.data.actions:
        for curve in curves_of(action):
            bone, kind = named(curve.data_path)
            if kind == "rotation_quaternion" and bone in closed:
                while len(curve.keyframe_points) > 1:
                    curve.keyframe_points.remove(curve.keyframe_points[-1], fast=True)
                curve.keyframe_points[0].co[1] = closed[bone][curve.array_index]
                curve.update()


def closed_pose(armature: bpy.types.Object) -> dict[str, tuple[float, float, float, float]]:
    """How each bone of the fingers is turned in a closed hand."""
    fingers = {bone.name for bone in armature.data.bones if bone.name.split("_")[0] in CURLED}
    pose = {bone: [1.0, 0.0, 0.0, 0.0] for bone in fingers}
    for curve in curves_of(bpy.data.actions[CLOSED]):
        bone, kind = named(curve.data_path)
        if kind == "rotation_quaternion" and bone in fingers:
            pose[bone][curve.array_index] = curve.evaluate(curve.range()[0])
    return {bone: tuple(turn) for bone, turn in pose.items()}


def hollow(armature: bpy.types.Object, side: str, closed: dict[str, tuple[float, float, float, float]]) -> Vector:
    """How far the middle of what a closed hand can hold is from its socket at rest, along the armature's axes."""
    bones = armature.data.bones
    socket = bones[f"socket_hand_{side}"].matrix_local
    middles = []
    for finger in FINGERS:
        joints, at = [], Matrix(bones[f"hand_{side}"].matrix_local)
        for part in (1, 2, 3):
            bone = bones[f"{finger}_0{part}_{side}"]
            at = at @ bone.parent.matrix_local.inverted() @ bone.matrix_local @ Quaternion(closed[bone.name]).to_matrix().to_4x4()
            joints.append(at.to_translation())
        joints.append(at @ Vector((0, bone.length, 0)))
        middles.append(round_middle(np.array([socket.inverted() @ joint for joint in joints])[:, (0, 2)]))
    across, _, out = np.insert(np.mean(middles, 0), 1, 0)
    return socket.to_3x3() @ Vector((across, 0, out))


def round_middle(places: np.ndarray) -> np.ndarray:
    """The middle of the circle that goes nearest to all these places."""
    sums = np.column_stack([2 * places, np.ones(len(places))])
    return np.linalg.lstsq(sums, (places**2).sum(-1), rcond=None)[0][:2]


def curves_of(action: bpy.types.Action) -> list[bpy.types.FCurve]:
    return [curve for layer in action.layers for strip in layer.strips for bag in strip.channelbags for curve in bag.fcurves]


def named(path: str) -> tuple[str, str]:
    """The bone a curve moves, and what of it."""
    bone = path.split('"')[1] if '"' in path else ""
    return bone, path.rsplit(".", 1)[-1]
