"""Which corners of a camp's model are loose cloth, and how each may move, for the game to have the wind move it.

Written into the model itself, as `wind` in its node's glTF extras: for each flag, banner or rag, the first of its
corners, the level way it streams to from its pole or swings off what it hangs on (x and z on the model's axes),
whether it streams (1) or hangs (0), and how far each of its corners is from where it is held, in centimetres. What it
does in the wind is the game's (`game/src/presentation/battle/babylon/wind/`).

Usage: python wind.py [--to <folder>] [<name> ...]
It writes this into models that are made already, a second or two each; `make.py` runs it for those it made.
"""
import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
PIPELINE = HERE.parent
sys.path[:0] = [str(HERE), *(str(PIPELINE / folder) for folder in ("scenery", "wardrobe", "sculpt", "pixel"))]

from camp_model import Model, runs, standing  # noqa: E402  The folders come first.
from part import Part  # noqa: E402

CM = 100


def cloths(model: Model, parts: Sequence[Part]) -> list[list[object]]:
    """What the model says of each of its cloths, in the order of its corners."""
    corners = model.corners
    said = []
    for part, there in zip(parts, runs(model, [part.points for part in parts])):
        if part.loose and there:
            far = [part.loose.far[np.argmin(np.linalg.norm(part.points - corner, axis=1))] for corner in corners[there]]
            x, y, _ = part.loose.way
            said.append([there.start, round(float(x), 3), round(float(-y), 3), int(part.loose.streams), [round(float(each) * CM) for each in far]])
    return said


def write(names: Sequence[str], folder: Path) -> None:
    """Writes into these models which of their corners the wind moves."""
    import shapes

    for name in names:
        model = Model(folder / f"{name}.glb")
        said = cloths(model, standing(shapes.SHAPES[name]()))
        model.note("wind", said or None)
        if said:
            print(name, len(said), "loose cloths", flush=True)


if __name__ == "__main__":
    import bpy
    import shapes

    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("names", nargs="*")
    asked.add_argument("--to", type=Path, default=PIPELINE.parent / "game" / "public" / "models" / "camp")
    given = asked.parse_args()
    bpy.ops.wm.read_homefile(use_empty=True)
    write([name for name in given.names or list(shapes.SHAPES) if (given.to / f"{name}.glb").exists()], given.to)
