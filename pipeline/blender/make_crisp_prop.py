"""Makes a prop from a detailed model made elsewhere, such as one AI made from a picture: small and crisp (crisp.py).

Usage: blender --background --python make_crisp_prop.py -- <in> <picture> <height> <triangles> <out.glb>
(or a Python with the bpy module: python make_crisp_prop.py <in> <picture> <height> <triangles> <out.glb>)

It stands on the origin at the bottom centre of its footprint, as tall as its height in metres. The script prints one
line starting with REPORT and a JSON object: seconds taken, triangles, and its width and depth in metres.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402

import blib  # noqa: E402
import clean_model  # noqa: E402
import crisp  # noqa: E402


def main(source: str, picture: str, height: str, triangles: str, out: str) -> None:
    started = time.time()
    blib.reset_scene()
    clean_model.imported(source)
    model = clean_model.meshes_joined()
    clean_model.as_prop(model, float(height))
    small = crisp.crisp(model, int(triangles), picture)
    clean_model.as_prop(small, float(height))
    low, high = clean_model.bounds(small)
    blib.set_active(small)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True)
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": blib.triangles(small), "width": round(high.x - low.x, 2), "depth": round(high.y - low.y, 2)}), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:5])
