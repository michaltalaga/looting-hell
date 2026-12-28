"""Gives the game rig clips from animation libraries, retargeted frame by frame.

Both rigs are first put in the same rest pose, the library's: each limb bone of the game rig is turned,
after its parent, to point where the library's bone of the same name points, as rests differ there (arms
straight out or hanging). The trunk, the bones on the body's middle (pelvis, spine, neck, head), keeps the
body's own rest: both rigs stand upright there, and the angle each rig gives these bones is its maker's
convention (MPFB's pelvis points back, Quaternius's forward, 47 degrees apart), so turning them to match
tilted the hips and hunched the back. In every frame each game bone then
turns from that pose as its library bone turns from its rest, in the armature's space; the pelvis also
moves as the library's does, scaled to the body's height. Bones the library lacks, such as the sockets,
follow their parents.

The animations folder says what to take: `sources.json` where each library came from and how its bones
are named, `clips.json` which clips the game gets and under which names. Both armatures stand at the
origin, unturned, as the glTF importer and body.py leave them.
"""
import json
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

FPS = 30
MOVING_BONE = "pelvis"  # the one game bone that moves as well as turns
MIDDLE_SHARE = 0.01  # a bone this close to the body's middle, as a share of the rig's height, is the trunk's
FINGERS = ("thumb_", "index_", "middle_", "ring_", "pinky_")


def hierarchy(armature: bpy.types.Object) -> list[bpy.types.Bone]:
    """Every bone, parents before children."""
    order: list[bpy.types.Bone] = []
    stack = [b for b in armature.data.bones if b.parent is None]
    while stack:
        bone = stack.pop()
        order.append(bone)
        stack.extend(bone.children)
    return order


def rest_rotation(bone: bpy.types.Bone) -> Quaternion:
    return bone.matrix_local.to_quaternion()


def direction(bone: bpy.types.Bone) -> Vector:
    return (bone.tail_local - bone.head_local).normalized()


def load_library(path: Path) -> bpy.types.Object:
    """Imports a library's armature and its clips; anything else in the file is dropped."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    added = [obj for obj in bpy.data.objects if obj not in before]
    armature = next(obj for obj in added if obj.type == "ARMATURE")
    for obj in added:
        if obj is not armature:
            bpy.data.objects.remove(obj, do_unlink=True)
    data = armature.animation_data_create()
    for track in list(data.nla_tracks):
        data.nla_tracks.remove(track)
    return armature


def bone_pairs(game: bpy.types.Object, library: bpy.types.Object, renames: dict[str, str]) -> dict[str, str]:
    """Game bone -> library bone, matched by name, ignoring case, after the library's renames."""
    by_name = {(renames.get(bone.name) or bone.name).lower(): bone.name for bone in library.data.bones}
    return {bone.name: by_name[bone.name.lower()] for bone in game.data.bones if bone.name.lower() in by_name}


def on_middle(bone: bpy.types.Bone, height: float) -> bool:
    """Whether the bone lies on the body's middle (the plane x = 0), as the trunk's bones do."""
    return max(abs(bone.head_local.x), abs(bone.tail_local.x)) < MIDDLE_SHARE * height


def aligned_rests(game: bpy.types.Object, library: bpy.types.Object, pairs: dict[str, str]) -> dict[str, Quaternion]:
    """Each game bone's rotation with the rig posed in the library's rest pose."""
    height = max(bone.tail_local.z for bone in game.data.bones)
    turns: dict[str, Quaternion] = {}
    for bone in hierarchy(game):
        turn = turns[bone.parent.name] if bone.parent else Quaternion()
        if bone.name in pairs and not on_middle(bone, height):
            pointing = turn @ direction(bone)
            turn = pointing.rotation_difference(direction(library.data.bones[pairs[bone.name]])) @ turn
        turns[bone.name] = turn
    return {bone.name: turns[bone.name] @ rest_rotation(bone) for bone in game.data.bones}


class Clip:
    """One clip being written: an f-curve per channel, filled a frame at a time."""

    def __init__(self, rig: bpy.types.Object, name: str, bones: list[str], frames: int):
        self.action = bpy.data.actions.new(name)
        self.action.use_fake_user = True
        rig.animation_data.action = self.action
        self.values: dict[tuple[str, int], list[float]] = {}
        self.frames = frames
        for bone in bones:
            for index in range(4):
                self.values[(f'pose.bones["{bone}"].rotation_quaternion', index)] = []
        for index in range(3):
            self.values[(f'pose.bones["{MOVING_BONE}"].location', index)] = []
        self.rig = rig
        self.last: dict[str, Quaternion] = {}

    def turn(self, bone: str, rotation: Quaternion) -> None:
        if bone in self.last:
            rotation.make_compatible(self.last[bone])  # no flips between frames
        self.last[bone] = rotation
        for index in range(4):
            self.values[(f'pose.bones["{bone}"].rotation_quaternion', index)].append(rotation[index])

    def move(self, location: Vector) -> None:
        for index in range(3):
            self.values[(f'pose.bones["{MOVING_BONE}"].location', index)].append(location[index])

    def write(self) -> None:
        for (path, index), values in self.values.items():
            curve = self.action.fcurve_ensure_for_datablock(self.rig, path, index=index)
            curve.keyframe_points.add(len(values))
            curve.keyframe_points.foreach_set("co", [c for frame, value in enumerate(values) for c in (frame, value)])
            curve.keyframe_points.foreach_set("interpolation", [bpy.types.Keyframe.bl_rna.properties["interpolation"].enum_items["LINEAR"].value] * len(values))
            curve.update()


def retarget(rig: bpy.types.Object, library: bpy.types.Object, pairs: dict[str, str], source: bpy.types.Action, name: str, starts: int = 0, frames: int | None = None) -> None:
    """Copies a library's clip onto the rig, from its start or a later frame on, whole or only so many frames of it."""
    aligned = aligned_rests(rig, library, pairs)
    library_rests = {bone.name: rest_rotation(bone) for bone in library.data.bones}
    order = hierarchy(rig)
    moving_from = library.data.bones[pairs[MOVING_BONE]].head_local
    scale = rig.data.bones[MOVING_BONE].head_local.z / moving_from.z
    first, last = (round(f) for f in source.frame_range)
    first += starts
    if frames:
        last = min(last, first + frames - 1)
    library.animation_data.action = source
    library.animation_data.action_slot = source.slots[0]
    clip = Clip(rig, name, [b.name for b in order if b.name in pairs], last - first + 1)
    scene = bpy.context.scene
    for frame in range(first, last + 1):
        scene.frame_set(frame)
        posed: dict[str, Quaternion] = {}
        for bone in order:
            parent = bone.parent
            if bone.name in pairs:
                library_bone = library.pose.bones[pairs[bone.name]]
                turned = library_bone.matrix.to_3x3().normalized().to_quaternion() @ library_rests[library_bone.name].inverted()
                posed[bone.name] = turned @ aligned[bone.name]
            else:
                # Unkeyed: it keeps its rest place under its parent.
                posed[bone.name] = (posed[parent.name] @ rest_rotation(parent).inverted() if parent else Quaternion()) @ rest_rotation(bone)
                continue
            above = posed[parent.name] @ rest_rotation(parent).inverted() if parent else Quaternion()
            clip.turn(bone.name, rest_rotation(bone).inverted() @ above.inverted() @ posed[bone.name])
        moved = (library.pose.bones[pairs[MOVING_BONE]].head - moving_from) * scale
        clip.move(rest_rotation(rig.data.bones[MOVING_BONE]).inverted() @ moved)
    clip.write()


def without_fingers(pairs: dict[str, str]) -> dict[str, str]:
    return {bone: other for bone, other in pairs.items() if not bone.startswith(FINGERS)}


def add_clips(rig: bpy.types.Object, animations: str, named: str = "clips.json") -> None:
    """Every clip of a list, by the name it gives. A clip's `starts` leaves out so many frames of its start, and its `frames` takes only that many; its `fingers`, when false, leaves them to whoever plays it, as they are closed round what the fighter holds."""
    folder = Path(animations)
    sources = json.loads((folder / "sources.json").read_text(encoding="utf-8"))
    clips = json.loads((folder / named).read_text(encoding="utf-8"))
    bpy.context.scene.render.fps = FPS
    rig.animation_data_create()
    for bone in rig.pose.bones:
        bone.rotation_mode = "QUATERNION"
    for library_id in dict.fromkeys(clip["library"] for clip in clips.values()):
        source = sources[library_id]
        actions_before = set(bpy.data.actions)
        library = load_library(folder / source["file"])
        imported = {action.name: action for action in bpy.data.actions if action not in actions_before}
        pairs = bone_pairs(rig, library, source.get("bones", {}))
        for name, clip in clips.items():
            if clip["library"] == library_id:
                retarget(rig, library, pairs if clip.get("fingers", True) else without_fingers(pairs), imported[clip["clip"]], name, clip.get("starts", 0), clip.get("frames"))
        armature = library.data
        bpy.data.objects.remove(library, do_unlink=True)
        bpy.data.armatures.remove(armature)
        for action in imported.values():
            bpy.data.actions.remove(action)
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.rotation_quaternion = Quaternion()
        bone.location = Vector()
