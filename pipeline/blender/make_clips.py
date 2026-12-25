"""Makes the file of clips that every fighter on one base body shares: the body's skeleton alone, with the
game's clips retargeted onto it. A fighter's own model holds no clips and names this file instead.

Usage: blender --background --python make_clips.py -- <base model> <animations folder> <out.glb> [<list of clips>]
(or a Python with the bpy module: python make_clips.py <base model> <animations folder> <out.glb> [<list of clips>])
The list is a file of the animations folder: `clips.json`, the game's own, unless another is named.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402

import blib  # noqa: E402
import retarget  # noqa: E402


def main(model: str, animations: str, out: str, named: str = "clips.json") -> None:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=model)
    rig = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    for obj in [obj for obj in bpy.data.objects if obj is not rig]:
        bpy.data.objects.remove(obj, do_unlink=True)
    # Nor the clips that the base model holds itself.
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    retarget.add_clips(rig, animations, named)
    # Only what the clips move: a bone's length stays its fighter's own.
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animation_mode="ACTIONS", export_force_sampling=False, export_optimize_animation_size=True)


if __name__ == "__main__":
    main(*blib.script_args()[:4])
