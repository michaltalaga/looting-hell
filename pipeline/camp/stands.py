"""Where the game may stand things in a camp's model, such as the relics a band keeps.

Written into the model itself, as `stands` in its node's glTF extras: for each place, in the order they are filled, the
middle of the floor there (x, y and z on the model's axes), how wide, tall and deep a thing may be, and the opening it is
seen through: how wide and tall that is and how far before the middle of the floor, all in metres.
What is put there is the game's (`game/src/presentation/camp/stage/relics.ts`).

Usage: python stands.py [--to <folder>] [<name> ...]
It writes this into models that are made already, a second or two each; `make.py` runs it for those it made.
"""
import argparse
import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
PIPELINE = HERE.parent
sys.path[:0] = [str(HERE), *(str(PIPELINE / folder) for folder in ("scenery", "wardrobe", "sculpt", "pixel"))]

from camp_model import Model, standing
from part import Prop


def stands(prop: Prop) -> list[list[float]]:
    """What a model says of the places in it: each is where the middle of its floor got to as the whole of it was bent and set down."""
    if not prop.places:
        return []
    floors = prop.parts[0].but(points=np.array([place.at for place in prop.places], np.float32), clay=None)
    there = standing(replace(prop, parts=[*prop.parts, floors]))[-1].points
    return [[round(float(size), 3) for size in (x, z, -y, place.wide, place.tall, place.deep, *place.opening)] for place, (x, y, z) in zip(prop.places, there)]


def write(names: Sequence[str], folder: Path) -> None:
    """Writes into these models where things may stand in them."""
    import shapes

    for name in names:
        said = stands(shapes.SHAPES[name]())
        Model(folder / f"{name}.glb").note("stands", said or None)
        if said:
            print(name, len(said), "places for things", flush=True)


if __name__ == "__main__":
    import bpy
    import shapes

    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("names", nargs="*")
    asked.add_argument("--to", type=Path, default=PIPELINE.parent / "game" / "public" / "models" / "camp")
    given = asked.parse_args()
    bpy.ops.wm.read_homefile(use_empty=True)
    write([name for name in given.names or list(shapes.SHAPES) if (given.to / f"{name}.glb").exists()], given.to)
