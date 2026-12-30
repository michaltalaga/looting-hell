"""Makes hell's creatures for a battle, each sculpted as one model for pixel art, with what they hold in their hands.

Usage: python make.py [--to <folder>] [id ...]

With no ids, every creature is made again. A creature is a stance (`stances.py`) and a module of its name in `pixel/`
that says its shapes; a new one is a line in each and in the game's list of whole models (`themes/lootingHell/figures/wholeModels.ts`).
Those in `smooth/` are the same for ordinary 3D, a look that is put away: they are made only once `MADE` names it.
"""
import argparse
import importlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
MODELS = HERE.parent.parent / "game" / "public" / "models" / "trial" / "creatures"
SMOOTH, PIXEL, HELD = "smooth", "pixel", "held"
SHARED = ("pixel", "dressed", "sculpt")
"""The folders of tools that both looks are made with."""
KITS = {SMOOTH: ("wardrobe", "trial/sculpt"), PIXEL: ("pixel_wardrobe",)}
"""The folders whose pieces each look's shapes borrow. The two name their modules alike, so each look is made in a process of its own."""
MADE = (PIXEL,)
"""The looks that models are made for: the game draws in no other."""
CREATURES = ("flayer", "hellhound", "doorkeeper", "cur")
WARDROBE = {SMOOTH: MODELS.parent.parent / "wardrobe" / HELD, PIXEL: MODELS.parent / "dressed" / "sculpted" / HELD}
"""Where what people hold is for each look."""
ENLARGED = {"great-halberd": ("halberd", 1.6)}
"""What creatures hold that is made as people's is, only so much larger: whose it is, and by how much."""
AT_ONCE = 3
"""How many models are made at the same time."""


def make_one(look: str, id: str, out: Path) -> str:
    """Writes one creature's model for a look, or all that is held in it, and says how large it came out."""
    sys.path[:0] = [str(folder) for folder in (HERE, HERE / look, *(HERE.parent / name for name in (*KITS[look], *SHARED)))]
    folder = out / look / HELD if id == HELD else out / look
    folder.mkdir(parents=True, exist_ok=True)
    made = held if id == HELD else body
    return "\n".join(f"{look} {path.stem}: {triangles}{path.stat().st_size // 1024} KB" for path, triangles in made(look, id, folder))


def body(look: str, id: str, folder: Path) -> list[tuple[Path, str]]:
    name, path = id.replace("-", "_"), folder / f"{id}.glb"
    stance = getattr(importlib.import_module("stances"), name.upper())
    shapes = importlib.import_module(name)
    if look == SMOOTH:
        triangles = importlib.import_module("smooth_model").write_smooth(shapes.figure, stance, path)
    else:
        triangles = importlib.import_module("pixel_model").write_pixels(shapes.PIXELS, stance, path)
    return [(path, f"{triangles} triangles, ")]


def held(look: str, id: str, folder: Path) -> list[tuple[Path, str]]:
    write = importlib.import_module("model").write_held if look == SMOOTH else importlib.import_module("tools").write_tool
    written = []
    for name, thing in importlib.import_module("weapons").HELD.items():
        write(thing(), folder / f"{name}.glb")
        written.append((folder / f"{name}.glb", ""))
    for name, (whose, larger) in ENLARGED.items():
        importlib.import_module("enlarged").write_enlarged(WARDROBE[look] / f"{whose}.glb", larger, folder / f"{name}.glb")
        written.append((folder / f"{name}.glb", ""))
    return written


def make_alone(look: str, id: str, out: Path) -> str:
    """Makes one model in a process of its own: Blender keeps one scene in a process."""
    return subprocess.run([sys.executable, __file__, "--to", out, "--look", look, id], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def main(wanted: list[str], out: Path) -> None:
    jobs = [(look, id) for look in MADE for id in (*(wanted or CREATURES), HELD)]
    with ThreadPoolExecutor(AT_ONCE) as workers:
        for said in workers.map(lambda job: make_alone(job[0], job[1], out), jobs):
            print(said, flush=True)


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--look", choices=KITS, help="make only this look's model of the one creature named, in this process")
    given = asked.parse_args()
    if given.look:
        print(make_one(given.look, given.ids[0], given.to))
    else:
        main(given.ids, given.to)
