"""Makes the model of a dressed figure for pixel art as it stands in the content editor, to be seen there before the game's own
is made (`make.py`): the same model, with every move in it.

Usage: python draft.py <outfit.json> [--clear] <out.glb>
(or blender --background --python draft.py -- <outfit.json> [--clear] <out.glb>)

The outfit is what the editor says the figure is put together from (`game/admin/lootingHell/wardrobe/outfit.ts`); `--clear`
asks for it in the manner that is clearer from near (`pipeline/pixel_wardrobe/manner.py`). The script
prints one line starting with REPORT and a JSON object: seconds taken and triangles.
"""
import argparse
import json
import sys
import time
from dataclasses import replace
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), *(str(HERE.parent / folder) for folder in ("pixel", "pixel_wardrobe"))]
from glb import Glb  # noqa: E402
from manner import CLEAR, FOR_BATTLE  # noqa: E402
from outfit import outfit_of  # noqa: E402
from pixel_figure import write_sculpted  # noqa: E402

PUBLIC = HERE.parent.parent / "game" / "public"


def main(spec: Path, out: Path, clear: bool) -> None:
    started = time.time()
    record = json.loads(spec.read_text(encoding="utf8"))
    # Nobody on a card in the editor is hurt.
    outfit = replace(outfit_of(record, PUBLIC), injuries=[])
    triangles = write_sculpted(outfit, Glb(outfit.clips), {move["id"]: move["clip"] for move in record["moves"]}, out, manner=CLEAR if clear else FOR_BATTLE)
    print("REPORT " + json.dumps({"seconds": round(time.time() - started, 1), "triangles": triangles}), flush=True)


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("spec", type=Path)
    asked.add_argument("out", type=Path)
    asked.add_argument("--clear", action="store_true")
    given = asked.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
    main(given.spec, given.out, given.clear)
