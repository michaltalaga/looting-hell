"""Writes what the game's rules know of a house built from a plan (its walls, its floor, what stands in it) into its content, and there and into its top's how large the models are, so that the two are never typed in twice.

Usage: python record.py <prop id>...
Run it after a change to a house's plan, before make_all.py. The houses are those of shapes.PLANS.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / "wardrobe"), str(HERE.parent / "sculpt")]

import numpy as np  # noqa: E402

from make_all import CONTENT  # noqa: E402
from part import warped  # noqa: E402
from planned import rules_of  # noqa: E402
from shapes import PLANS, SHAPES  # noqa: E402


def size_of(shape: str) -> dict[str, float]:
    """How large a model is as it is built: made at any other size, its walls would not be where the rules have them."""
    prop = SHAPES[shape]()
    points = np.concatenate([warped(part, prop.warp).points if prop.warp else part.points for part in prop.parts])
    low, high = points.min(0), points.max(0)
    return {"width": round(float(high[0] - low[0]), 2), "depth": round(float(high[1] - low[1]), 2), "height": round(float(high[2]), 2)}


def write(prop: str) -> None:
    file = CONTENT / f"{prop}.json"
    record = json.loads(file.read_text())
    record["size"] = size_of(record["shape"])
    record["house"] = {**{key: record["house"][key] for key in ("top", "door")}, **rules_of(PLANS[record["shape"]])}
    save(file, record)
    top_file = CONTENT / f"{record['house']['top']}.json"
    top = json.loads(top_file.read_text())
    save(top_file, {**top, "size": size_of(top["shape"])})


def save(file: Path, record: dict[str, object]) -> None:
    file.write_text(json.dumps(record, indent=2) + "\n")


if __name__ == "__main__":
    for prop in sys.argv[1:]:
        write(prop)
