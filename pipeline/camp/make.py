"""Makes the camp's models, sculpted in code as the scenery is: the gate of Hell, each building at each of its levels, and what stands where a band gathers. Then `raising.py` writes into each building how it goes up, `wind.py` into every model which of its cloth the wind moves, and `stands.py` where things may stand in it.

Usage: python make.py [--to <folder>] [<name> ...]
Without names it makes them all, two at a time, about 20 seconds each; `shapes.py` names them.
"""
import argparse
import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
PIPELINE = HERE.parent
MODELS = PIPELINE.parent / "game" / "public" / "models" / "camp"
AT_ONCE = 2
"""How many are made at a time: each keeps several processors busy."""
# The scenery's planks, walls and surfaces are used as they are, and so are the tools under them.
sys.path[:0] = [str(HERE), *(str(PIPELINE / folder) for folder in ("scenery", "wardrobe", "sculpt"))]


def make_here(name: str, out: Path) -> None:
    """Makes one model in this process: Blender keeps one scene in a process."""
    import bpy
    import numpy as np

    import bake
    import paints  # noqa: F401  Its surfaces join the scenery's.
    import shapes

    started = time.time()
    bpy.ops.wm.read_homefile(use_empty=True)
    prop = shapes.SHAPES[name]()
    points = np.concatenate([part.points for part in prop.parts])
    low, high = points.min(0), points.max(0)
    triangles = bake.write(prop, (*(high - low)[:2].tolist(), float(high[2])), out / f"{name}.glb")
    said = {"seconds": round(time.time() - started, 1), "triangles": triangles, "size": [round(float(side), 2) for side in (*(high - low)[:2], high[2])], "kilobytes": (out / f"{name}.glb").stat().st_size // 1024}
    print("REPORT " + json.dumps(said), flush=True)


def make(name: str, out: Path) -> str:
    done = subprocess.run([sys.executable, __file__, "--here", "--to", out, name], capture_output=True, text=True, check=False)
    report = next((line for line in done.stdout.splitlines() if line.startswith("REPORT ")), None)
    if done.returncode or not report:
        raise SystemExit(f"{name}: {done.stderr[-2000:]}")
    return f"{name} {report}"


def main(wanted: list[str], out: Path) -> None:
    import shapes

    with ThreadPoolExecutor(AT_ONCE) as pool:
        for line in pool.map(lambda name: make(name, out), wanted or list(shapes.SHAPES)):
            print(line, flush=True)
    # Once all are made, as a building's next level says which of its pieces stood at the level below.
    subprocess.run([sys.executable, HERE / "raising.py", "--to", out, *wanted], check=True)
    subprocess.run([sys.executable, HERE / "wind.py", "--to", out, *wanted], check=True)
    subprocess.run([sys.executable, HERE / "stands.py", "--to", out, *wanted], check=True)


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("names", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--here", action="store_true", help="make the one model named in this process, and nothing else")
    given = asked.parse_args()
    if given.here:
        make_here(given.names[0], given.to)
    else:
        main(given.names, given.to)
