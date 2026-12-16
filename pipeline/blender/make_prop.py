"""Makes one prop from its shape at its size and exports it as a GLB.

Usage: blender --background --python make_prop.py -- <shape> <width> <depth> <height> <out.glb>
(or a Python with the bpy module: python make_prop.py <shape> <width> <depth> <height> <out.glb>)

The shapes are the ones props.py names; the size is in metres. The script prints one line starting with
REPORT and a JSON object: seconds taken and triangles.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import blib  # noqa: E402
import props  # noqa: E402


def main(shape: str, width: str, depth: str, height: str, out: str) -> None:
    started = time.time()
    if shape not in props.SHAPES:
        raise SystemExit(f"Unknown shape {shape!r}; known: {', '.join(sorted(props.SHAPES))}")
    obj = props.make(shape, (float(width), float(depth), float(height)))
    triangles = blib.triangles(obj)
    props.export(obj, out)
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": triangles}), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:5])
