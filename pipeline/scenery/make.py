"""Makes a prop in the grim figures' style, from its shape, at its size, as a GLB.

Usage: python make.py <shape> <width> <depth> <height> <out.glb>
(or blender --background --python make.py -- <shape> <width> <depth> <height> <out.glb>)

The shapes are the ones shapes.py names; the size is in metres. The script prints one line starting with
REPORT and a JSON object: seconds taken and triangles.
"""
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).parent
# The wardrobe's paints and the sculptor's tools are used as they are.
sys.path[:0] = [str(HERE), str(HERE.parent / "wardrobe"), str(HERE.parent / "sculpt")]

import bpy  # noqa: E402
import bake  # noqa: E402
import shapes  # noqa: E402


def main(shape: str, width: str, depth: str, height: str, out: str) -> None:
    started = time.time()
    if shape not in shapes.SHAPES:
        raise SystemExit(f"Unknown shape {shape!r}; known: {', '.join(sorted(shapes.SHAPES))}")
    bpy.ops.wm.read_homefile(use_empty=True)
    triangles = bake.write(shapes.SHAPES[shape](), (float(width), float(depth), float(height)), Path(out))
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": triangles}), flush=True)


if __name__ == "__main__":
    main(*(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])[:5])
