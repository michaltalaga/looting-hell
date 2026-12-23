"""Makes the file of clips every fighter of one body family shares: the family body's skeleton alone, with its clips.
A clip's move or stretch of a bone that never leaves the bone's rest is left out, so each fighter's own bone lengths
stay its own (a figure drawn with longer arms gets longer arm bones).

Usage: blender --background --python family_clips.py -- <body.glb> <out.glb>
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402

import blib  # noqa: E402

AT_REST = 1e-4
REST_VALUE = {"location": 0.0, "scale": 1.0}


def channel_bags(action: bpy.types.Action) -> list:
    return [bag for layer in action.layers for strip in layer.strips for bag in strip.channelbags]


def at_rest(curve: bpy.types.FCurve) -> bool:
    rest = REST_VALUE.get(curve.data_path.rsplit(".", 1)[-1])
    return rest is not None and all(abs(key.co[1] - rest) < AT_REST for key in curve.keyframe_points)


def main(body: str, out: str) -> None:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=body)
    rig = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    for obj in [obj for obj in bpy.data.objects if obj is not rig]:
        bpy.data.objects.remove(obj, do_unlink=True)
    write_clips(out)


def write_clips(out: str) -> None:
    """Writes the skeleton that is open, alone, with its clips."""
    dropped = 0
    for action in bpy.data.actions:
        for bag in channel_bags(action):
            for curve in [curve for curve in bag.fcurves if at_rest(curve)]:
                bag.fcurves.remove(curve)
                dropped += 1
    print("channels left out, at rest throughout:", dropped)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animation_mode="ACTIONS", export_force_sampling=False, export_optimize_animation_size=True)


if __name__ == "__main__":
    main(*blib.script_args()[:2])
