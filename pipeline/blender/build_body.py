"""Builds one body from a spec and exports it as a GLB.

Usage: blender --background --python build_body.py -- <spec.json> <sources folder> <out.glb>
(or a Python with the bpy module: python build_body.py <spec.json> <sources folder> <out.glb>)

The spec holds a name, MPFB's macros and its targets; the content editor works them out from a
body's sliders. The sources folder holds the textures and the animations the body gets. The script prints one line starting with REPORT and a JSON object: seconds taken,
height and triangles per part.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402

import blib  # noqa: E402
import body  # noqa: E402
import detail  # noqa: E402
import materials  # noqa: E402
import retarget  # noqa: E402


def main(spec_path: str, sources: str, out: str) -> None:
    started = time.time()
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    materials.textures_dir = str(Path(sources) / "textures")
    blib.reset_scene()
    rig, parts, far = body.build(spec)
    materials.dress(parts)
    materials.dress(far)
    layers = {name: parts[name] for name in detail.COVERING}
    pieces = {**detail.cut_covered_skin(parts["body"], layers), **detail.cut_covered_skin(far["body"], layers)}
    retarget.add_clips(rig, str(Path(sources) / "animations"))
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animation_mode="ACTIONS", export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    report = {
        "seconds": round(time.time() - started, 1),
        "height": round(max(v.co.z for v in parts["head"].data.vertices), 3),
        "triangles": {obj.name: blib.triangles(obj) for obj in [*parts.values(), *far.values(), *pieces.values()]},
    }
    print("REPORT " + json.dumps(report), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:3])
