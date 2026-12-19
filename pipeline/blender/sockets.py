"""Sockets: non-bending bones where rigid parts and weapons attach, the same on every rig the game draws.

A rig's own bones are found by name whatever their case, since one library names the head `head` and another `Head`.
"""
import bpy
from mathutils import Vector

import blib


def _bone(bones, name: str):
    return next(bone for bone in bones if bone.name.lower() == name)


def add_sockets(rig: bpy.types.Object) -> None:
    """Non-bending bones where rigid parts and weapons attach."""
    blib.set_active(rig)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = rig.data.edit_bones
    for side in ("l", "r"):
        hand = _bone(bones, f"hand_{side}")
        index, pinky, middle = (_bone(bones, f"{finger}_01_{side}") for finger in ("index", "pinky", "middle"))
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
    head = _bone(bones, "head")
    sock = bones.new("socket_head")
    sock.head = head.head + (head.tail - head.head) * 0.55
    sock.tail = sock.head + Vector((0, 0, 0.08))
    sock.roll = 0
    sock.parent = head
    sock.use_deform = False
    spine = _bone(bones, "spine_03")
    sock = bones.new("socket_back")
    sock.head = spine.head + Vector((0, 0.12, 0.05))
    sock.tail = sock.head + Vector((0, 0, 0.08))
    sock.parent = spine
    sock.use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")
