"""Makes the game's models of one dressed figure anew, as the content editor does by itself once a changed figure is saved:
all that `make.py` makes of it.

Usage: python make_one.py <figure.json> <folder>
(or blender --background --python make_one.py -- <figure.json> <folder>)

The figure is one of those that `game/tools/figures/outfits.ts` tells of; its models go into the looks' folders there.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from make import make_figure, make_folders, make_held, make_moves, write_made_from  # noqa: E402


def main(figure: str, folder: str) -> None:
    record, out = json.loads(Path(figure).read_text(encoding="utf8")), Path(folder)
    make_folders(out)
    print(make_figure(record, out), flush=True)
    make_moves([record], out)
    make_held([record], out)
    write_made_from([record], out)


if __name__ == "__main__":
    main(*(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])[:2])
