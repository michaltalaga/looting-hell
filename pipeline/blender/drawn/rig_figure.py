"""Rigs a painted figure on its family's body: the body's skeleton and skin weights, then its cloth settled. The model
holds no clips: like every fighter of its family it names the file of clips they share, from its own folder.

Usage: blender --background --python rig_figure.py -- <painted.glb> <body.glb> <loose|tight> <clips file> <out.glb>
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402

import blib  # noqa: E402
import body_weights  # noqa: E402
import cloth_layers  # noqa: E402

CLIPS = "clips"  # the skeleton's glTF extra naming the shared clips, as kit fighters' do
LOOSE = "loose"


def main(painted: str, body: str, cloth: str, clips: str, out: str) -> None:
    blib.reset_scene()
    rig, figure = body_weights.rig_on_body(painted, body)
    cloth_layers.settle(rig, figure, cloth == LOOSE)
    if rig.animation_data:
        rig.animation_data.action = None
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    figure.name = "fighter"
    rig[CLIPS] = clips
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=False, export_extras=True, export_image_format="JPEG")
    print("rigged figure", out, blib.triangles(figure), "triangles")


if __name__ == "__main__":
    main(*blib.script_args()[:5])
