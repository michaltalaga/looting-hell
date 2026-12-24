"""Makes pieces of the wardrobe for a build, each a model of its own on the build's bones; the piece `clips` is the moves they all share, and the build `held` makes what is carried.

Usage: python make.py <model with the build's bones.glb> <build> <folder the models go into> <piece>...
For what is carried, the first is the folder of the game's plain parts instead.
"""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / "sculpt")]
import hands
from build import SHAPES, Shape, build_of
from figure import load_rig
from model import bones_of, write, write_held
from pieces import HELD, pieces_for

CLIPS = "clips.glb"


def open_rig(path: Path, shape: Shape) -> bpy.types.Object:
    """A build's bones and moves, its joints where its shape has them and its sockets where its hands hold things."""
    armature = load_rig(path)
    move_joints(armature, shape)
    hands.give_grips(armature)
    return armature


def move_joints(armature: bpy.types.Object, shape: Shape) -> None:
    """Moves joints with all that hangs from them. Moves turn each bone anew, so they still fit."""
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (across, back, up) in shape.moved.items():
        for bone, side in {name: 1, f"{name.removesuffix('_l')}_r": -1}.items() if name.endswith("_l") else [(name, 1)]:
            joint = armature.data.edit_bones[bone]
            for moved in (joint, *joint.children_recursive):
                moved.head += (way := Vector((side * across, back, up)))
                moved.tail += way
    bpy.ops.object.mode_set(mode="OBJECT")


if __name__ == "__main__":
    rig, name, folder, *wanted = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for piece in wanted:
        if name == "held":
            write_held(HELD[piece](Path(rig)), Path(folder) / f"{piece}.glb")
            continue
        if piece == "clips":
            # Imported last: it puts Blender's own folder of scripts first, whose `atlas` is another than the sculptor's.
            sys.path.append(str(HERE.parent / "blender" / "drawn"))
            import family_clips

            hands.close_hands(open_rig(Path(rig), SHAPES[name]))
            family_clips.write_clips(str(Path(folder) / CLIPS))
            continue
        armature = open_rig(Path(rig), SHAPES[name])
        for clip in list(armature.animation_data.nla_tracks) if armature.animation_data else []:
            armature.animation_data.nla_tracks.remove(clip)
        armature.data.pose_position = "REST"
        if piece == "body":
            armature["clips"] = CLIPS  # The skeleton's glTF extra that names the file of its moves.
        build = build_of(name, bones_of(armature))
        write(pieces_for(build)[piece](build), build, armature, Path(folder) / f"{piece}.glb")
