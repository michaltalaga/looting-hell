"""Makes one rigid part from its shape and exports it as a GLB.

Usage: blender --background --python make_part.py -- <shape> <out.glb>
(or a Python with the bpy module: python make_part.py <shape> <out.glb>)

The shapes are the ones parts.py names. The script prints one line starting with REPORT and a JSON
object: seconds taken and triangles.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import blib  # noqa: E402
import parts  # noqa: E402


def main(shape: str, out: str) -> None:
    started = time.time()
    if shape not in parts.SHAPES:
        raise SystemExit(f"Unknown shape {shape!r}; known: {', '.join(sorted(parts.SHAPES))}")
    obj = parts.make(shape)
    triangles = blib.triangles(obj)
    parts.export(obj, out)
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": triangles}), flush=True)


if __name__ == "__main__":
    main(*blib.script_args()[:2])
