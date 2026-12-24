"""Makes the content's dressed figures ready for a battle, each as one model for ordinary 3D and one for pixel art made from
it, and a third sculpted for pixel art where all it wears and holds has shapes there (`pipeline/pixel_wardrobe/`), and says
in the trial battle's content which models each look draws them from.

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
sys.path[:0] = [str(REPOSITORY / "pipeline" / folder) for folder in ("pixel", "pixel_wardrobe")]
from for_pixels import write_for_pixels
from glb import Glb
from held import is_painted, write_plain
from outfit import outfit_of
from pixel_figure import can_be_sculpted, write_sculpted
from tools import TOOLS, write_tool
from whole import write_whole

GAME = REPOSITORY / "game"
PUBLIC = GAME / "public"
OUTFITS = GAME / "tools" / "figures" / "outfits.ts"
FACES = REPOSITORY / "pipeline" / "sources" / "dressed-figures" / "faces.json"
MODELS = PUBLIC / "models" / "trial" / "dressed"
DRAWN_FROM = GAME / "src" / "themes" / "trialBattle" / "content" / "dressedFigures.json"
"""Where the game reads which models each look draws a figure from."""
PLAYED = ("idle", "walk", "attack", "death")
"""The moves a battle plays."""
SMOOTH, PIXEL, SCULPTED, HELD = "smooth", "pixel", "sculpted", "held"
AT_ONCE = 3
"""How many figures are made at the same time."""


def clips_for(record: dict) -> dict[str, str]:
    """The clips a battle plays of a figure, by its moves: those the content editor shows, which fit what it holds."""
    clip_of = {move["id"]: move["clip"] for move in record["moves"]}
    return {move: clip_of[move] for move in PLAYED}


def make_figure(record: dict, out: Path) -> str:
    """Writes a figure's models and says how large they came out."""
    faces = json.loads(FACES.read_text())
    outfit = outfit_of(record, PUBLIC)
    library, clips = Glb(outfit.clips), clips_for(record)
    said = [outfit.id]
    writers = {SMOOTH: write_whole, PIXEL: partial(write_for_pixels, faces=faces)} | ({SCULPTED: write_sculpted} if can_be_sculpted(outfit) else {})
    for look, write in writers.items():
        path = out / look / f"{outfit.id}.glb"
        triangles = write(outfit, library, clips, path=path)
        said.append(f"{look}: {triangles} triangles, {path.stat().st_size // 1024} KB")
    return "; ".join(said)


def make_alone(id: str, out: Path) -> str:
    """Makes one figure in a process of its own: Blender keeps one scene in a process."""
    return subprocess.run([sys.executable, __file__, "--to", out, "--models-only", id], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def make_held(records: list[dict], out: Path) -> None:
    """What is held, for pixel art: copies in plain colours of those painted with a picture, and those sculpted for it."""
    for model in {thing["model"] for record in records for thing in record["attached"]}:
        thing = Glb(PUBLIC / model.lstrip("/"))
        if is_painted(thing):
            write_plain(thing, out / PIXEL / HELD / Path(model).name)
    for name, parts in TOOLS.items():
        write_tool(parts(), out / SCULPTED / HELD / f"{name}.glb")


def drawn_from(record: dict, look: str) -> dict:
    """The models a look draws a figure from, by their addresses in the game."""

    def model_of(thing: dict) -> str:
        own = MODELS / look / HELD / Path(thing["model"]).name
        return address(own) if own.exists() else thing["model"].lstrip("/")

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
    for folder in (out / SMOOTH, out / PIXEL / HELD, out / SCULPTED / HELD):
        folder.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(AT_ONCE) as workers:
        for said in workers.map(partial(make_alone, out=out), [record["id"] for record in chosen]):
            print(said, flush=True)
    make_held(records, out)
    if out == MODELS:
        DRAWN_FROM.write_text(json.dumps({record["id"]: {look: drawn_from(record, look) for look in (SMOOTH, PIXEL, SCULPTED) if (MODELS / look / f"{record['id']}.glb").exists()} for record in records}, indent=2) + "\n")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--models-only", action="store_true", help="make these figures' models here, one after another, and nothing else")
    given = asked.parse_args()
    main(given.ids, given.to, given.models_only)
