"""Makes the content's dressed figures ready for a battle, each as one model for ordinary 3D and one for pixel art, and
says in the trial battle's content which models each look draws them from.

Usage: python make.py [--to <folder>] [--models-only] [id ...]

With no ids, every figure is made again; with a folder, the models go there and the game's files stay as they are. A
figure is put together as the content editor shows it (`game/tools/figures/outfits.ts` says from what), so a piece or a
figure that changes only needs this run again.
"""
import argparse
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

REPOSITORY = Path(__file__).parent.parent.parent
sys.path.insert(0, str(REPOSITORY / "pipeline" / "pixel"))
from for_pixels import write_for_pixels
from glb import Glb
from held import is_painted, write_plain
from outfit import outfit_of
from whole import write_whole

GAME = REPOSITORY / "game"
PUBLIC = GAME / "public"
OUTFITS = GAME / "tools" / "figures" / "outfits.ts"
SOURCES = REPOSITORY / "pipeline" / "sources" / "dressed-figures"
MODELS = PUBLIC / "models" / "trial" / "dressed"
DRAWN_FROM = GAME / "src" / "themes" / "trialBattle" / "content" / "dressedFigures.json"
"""Where the game reads which models each look draws a figure from."""
SMOOTH, PIXEL, HELD = "smooth", "pixel", "held"
AT_ONCE = 3
"""How many figures are made at the same time."""


def clips_for(held: list[dict], moves: dict) -> dict:
    """The moves a figure plays: its strike by what is in its right hand."""
    weapon = Path(held[0]["model"]).stem if held else ""
    return moves["clips"] | {"attack": moves["strikes"].get(weapon, moves["clips"]["attack"])}


def make_figure(record: dict, out: Path) -> str:
    """Writes both models of a figure and says how large they came out."""
    moves, faces = (json.loads((SOURCES / name).read_text()) for name in ("moves.json", "faces.json"))
    outfit = outfit_of(record, PUBLIC)
    library, clips = Glb(outfit.clips), clips_for(outfit.held, moves)
    said = [outfit.id]
    for look, write in {SMOOTH: write_whole, PIXEL: partial(write_for_pixels, faces=faces)}.items():
        path = out / look / f"{outfit.id}.glb"
        triangles = write(outfit, library, clips, path=path)
        said.append(f"{look}: {triangles} triangles, {path.stat().st_size // 1024} KB")
    return "; ".join(said)


def make_alone(id: str, out: Path) -> str:
    """Makes one figure in a process of its own: Blender keeps one scene in a process."""
    return subprocess.run([sys.executable, __file__, "--to", out, "--models-only", id], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def make_held(records: list[dict], out: Path) -> None:
    """The copies for pixel art of the things held that need one."""
    for model in {thing["model"] for record in records for thing in record["attached"]}:
        thing = Glb(PUBLIC / model.lstrip("/"))
        if is_painted(thing):
            write_plain(thing, out / PIXEL / HELD / Path(model).name)


def drawn_from(record: dict, look: str) -> dict:
    """The models a look draws a figure from, by their addresses in the game."""

    def model_of(thing: dict) -> str:
        plain = MODELS / PIXEL / HELD / Path(thing["model"]).name
        return address(plain) if look == PIXEL and plain.exists() else thing["model"].lstrip("/")

    def held(thing: dict) -> dict:
        return {"model": model_of(thing), "bone": thing["bone"], "fit": {name: dict(zip("xyz", thing.get(name, (0, 0, 0)))) for name in ("turn", "offset")}}

    return {"body": address(MODELS / look / f"{record['id']}.glb"), "held": [held(thing) for thing in record["attached"]]}


def address(path: Path) -> str:
    return path.relative_to(PUBLIC).as_posix()


def main(wanted: list[str], out: Path, models_only: bool) -> None:
    records = json.loads(subprocess.run(["node", OUTFITS], check=True, stdout=subprocess.PIPE, text=True).stdout)
    chosen = [record for record in records if not wanted or record["id"] in wanted]
    if models_only:
        for record in chosen:
            print(make_figure(record, out))
        return
    for folder in (out / SMOOTH, out / PIXEL / HELD):
        folder.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(AT_ONCE) as workers:
        for said in workers.map(partial(make_alone, out=out), [record["id"] for record in chosen]):
            print(said, flush=True)
    make_held(records, out)
    if out == MODELS:
        DRAWN_FROM.write_text(json.dumps({record["id"]: {look: drawn_from(record, look) for look in (SMOOTH, PIXEL)} for record in records}, indent=2) + "\n")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--models-only", action="store_true", help="make these figures' models here, one after another, and nothing else")
    given = asked.parse_args()
    main(given.ids, given.to, given.models_only)
