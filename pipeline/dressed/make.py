"""Makes the content's dressed figures ready for a battle, each as one model for ordinary 3D, one for pixel art made from
it, and one sculpted for pixel art (`pipeline/pixel_wardrobe/`), and says in the trial battle's content which models each
look draws them from.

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
from dataclasses import replace
from functools import partial
from pathlib import Path

REPOSITORY = Path(__file__).parent.parent.parent
sys.path[:0] = [str(REPOSITORY / "pipeline" / folder) for folder in ("pixel", "pixel_wardrobe")]
from for_pixels import KEYS_A_SECOND, write_for_pixels
from glb import Glb
from held import is_painted, write_plain
from moves import write_moves
from outfit import outfit_of
from pixel_figure import write_sculpted
from proportions import grown
from tools import TOOLS, write_tool
from whole import clips_of, write_whole

GAME = REPOSITORY / "game"
PUBLIC = GAME / "public"
OUTFITS = GAME / "tools" / "figures" / "outfits.ts"
FACES = REPOSITORY / "pipeline" / "sources" / "dressed-figures" / "faces.json"
MODELS = PUBLIC / "models" / "trial" / "dressed"
DRAWN_FROM = GAME / "src" / "themes" / "trialBattle" / "content" / "dressedFigures.json"
"""Where the game reads which models each look draws a figure from."""
PLAYED = ("idle", "walk", "attack", "death")
"""The moves a battle plays, which every model holds. The rest are in files that the models for pixel art name, one for all of a build that use what they hold alike; in ordinary 3D the wardrobe's own library has them."""
SMOOTH, PIXEL, SCULPTED, HELD, MOVES = "smooth", "pixel", "sculpted", "held", "moves"
MADE_FROM = "made.json"
"""Beside the sculpted models: what each was made from, by which the content editor knows whether one still shows its figure."""
AT_ONCE = 3
"""How many figures are made at the same time."""


def clips_for(record: dict, played: bool) -> dict[str, str]:
    """The clips of a figure that a battle plays, or the rest, by its moves: those the content editor shows, which fit what it holds."""
    return {move["id"]: move["clip"] for move in record["outfit"]["moves"] if (move["id"] in PLAYED) == played}


def moves_file(record: dict) -> str:
    """The file of the rest of a figure's moves: that of its build and of how it uses what it holds."""
    return f"{Path(record['outfit']['model']).parent.name}-{record['handling']}.glb"


def make_figure(record: dict, out: Path) -> str:
    """Writes a figure's models and says how large they came out."""
    faces = json.loads(FACES.read_text())
    outfit = outfit_of(record["outfit"], PUBLIC)
    library, clips = Glb(outfit.clips), clips_for(record, played=True)
    for_pixels = replace(outfit, skeleton=outfit.skeleton.with_moves_in(f"../{MOVES}/{moves_file(record)}"))
    said = [record["id"]]
    writers = {SMOOTH: (write_whole, outfit), PIXEL: (partial(write_for_pixels, faces=faces), for_pixels), SCULPTED: (write_sculpted, for_pixels)}
    for look, (write, made) in writers.items():
        path = out / look / f"{record['id']}.glb"
        triangles = write(made, library, clips, path=path)
        said.append(f"{look}: {triangles} triangles, {path.stat().st_size // 1024} KB")
    return "; ".join(said)


def make_alone(id: str, out: Path) -> str:
    """Makes one figure in a process of its own: Blender keeps one scene in a process."""
    return subprocess.run([sys.executable, __file__, "--to", out, "--models-only", id], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def make_moves(records: list[dict], out: Path) -> None:
    """The moves no battle plays, on bones in the proportions of pixel art."""
    for file, record in {moves_file(record): record for record in records}.items():
        outfit = outfit_of(record["outfit"], PUBLIC)
        bones, library = grown(outfit.skeleton, [])[0], Glb(outfit.clips)
        write_moves(out / MOVES / file, bones.nodes, bones.root, lambda writer: clips_of(writer, bones.nodes, library, clips_for(record, played=False), KEYS_A_SECOND))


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

    body = {"body": address(MODELS / look / f"{record['id']}.glb")} | ({"fleshless": True} if record["outfit"]["fleshless"] else {})
    return body | {"held": [held(thing) for thing in record["attached"]]}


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
    make_moves(records, out)
    make_held(records, out)
    write_made_from(chosen, out)
    if out == MODELS:
        write_list(records)


def write_made_from(made: list[dict], out: Path) -> None:
    """Notes what the figures just made were made from, beside those made before."""
    path = out / SCULPTED / MADE_FROM
    before = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps(dict(sorted((before | {record["id"]: record["outfit"] for record in made}).items())), indent=2) + "\n")


def write_list(records: list[dict]) -> None:
    """Says in the game's content which models each look draws each figure from."""
    drawn = {record["id"]: {look: drawn_from(record, look) for look in (SMOOTH, PIXEL, SCULPTED) if (MODELS / look / f"{record['id']}.glb").exists()} for record in records}
    DRAWN_FROM.write_text(json.dumps(drawn, indent=2) + "\n")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--models-only", action="store_true", help="make these figures' models here, one after another, and nothing else")
    given = asked.parse_args()
    main(given.ids, given.to, given.models_only)
