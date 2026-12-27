"""Makes the content's dressed figures ready for a battle, each as one model for ordinary 3D, one for pixel art made from
it, and one sculpted for pixel art (`pipeline/pixel_wardrobe/`), some once more in a clearer manner, and says in the trial battle's content which models each
look draws them from. The content editor makes a figure changed in it by itself (`make_one.py`).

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
from moves import FALLS, write_moves
from outfit import outfit_of
from manner import CLEAR, FOR_BATTLE
from pixel_figure import write_sculpted
from proportions import grown
from tools import write_tool
from whole import clips_of, write_whole

GAME = REPOSITORY / "game"
PUBLIC = GAME / "public"
OUTFITS = GAME / "tools" / "figures" / "outfits.ts"
FACES = REPOSITORY / "pipeline" / "sources" / "dressed-figures" / "faces.json"
CLEARER = REPOSITORY / "pipeline" / "sources" / "dressed-figures" / "clearer.json"
"""Who is sculpted for pixel art once more, clearer to those who see them from near."""
MODELS = PUBLIC / "models" / "trial" / "dressed"
PLAYED = ("idle", "idle-shift", "idle-look", "walk", "run", "attack", "reload", "hit", *FALLS)
"""The moves a battle plays, which every model holds. The rest are in files that the models for pixel art name, one for all of a build that use what they hold alike; in ordinary 3D the wardrobe's own library has them."""
SMOOTH, PIXEL, SCULPTED, CLEAR_LOOK, HELD, MOVES = "smooth", "pixel", "sculpted", "clear", "held", "moves"
MADE_FROM = "made.json"
"""Beside the sculpted models: what each was made from, by which the content editor knows whether one still shows its figure."""
FROM_AFAR = 0.5
"""How large the pictures are, beside a fighter's, of somebody who never fights: they are only seen across a camp."""
AT_ONCE = 3
"""How many figures are made at the same time."""


def clips_for(record: dict, played: bool) -> dict[str, str]:
    """The clips of a figure that a battle plays, or the rest, by its moves: those the content editor shows, which fit what it holds."""
    return {move["id"]: move["clip"] for move in record["outfit"]["moves"] if (move["id"] in PLAYED) == played}


def moves_file(record: dict) -> str:
    """The file of the rest of a figure's moves: that of its build and of how it uses what it holds."""
    return f"{Path(record['outfit']['model']).parent.name}-{record['handling']}.glb"


def make_folders(out: Path) -> None:
    for folder in (out / SMOOTH, out / PIXEL / HELD, out / SCULPTED / HELD, out / CLEAR_LOOK / HELD):
        folder.mkdir(parents=True, exist_ok=True)


def make_figure(record: dict, out: Path) -> str:
    """Writes a figure's models, the one cut down for pixel art only of who may be seen in a battle, and says how large they came out."""
    faces = json.loads(FACES.read_text(encoding="utf8"))
    outfit = outfit_of(record["outfit"], PUBLIC)
    library, clips = Glb(outfit.clips), clips_for(record, played=True)
    for_pixels = replace(outfit, skeleton=outfit.skeleton.with_moves_in(f"../{MOVES}/{moves_file(record)}"))
    said = [record["id"]]
    writers = {SMOOTH: (partial(write_whole, detail=1.0 if record["fights"] else FROM_AFAR), outfit), SCULPTED: (write_sculpted, for_pixels)}
    if record["fights"]:
        writers[PIXEL] = (partial(write_for_pixels, faces=faces), for_pixels)
    if record["id"] in json.loads(CLEARER.read_text(encoding="utf8")):
        writers[CLEAR_LOOK] = (partial(write_sculpted, manner=CLEAR), for_pixels)
    for look, (write, made) in writers.items():
        path = out / look / f"{record['id']}.glb"
        triangles = write(made, library, clips, path=path)
        said.append(f"{look}: {triangles} triangles, {path.stat().st_size // 1024} KB")
    return "; ".join(said)


def make_alone(id: str, out: Path) -> str:
    """Makes one figure in a process of its own: Blender keeps one scene in a process."""
    return subprocess.run([sys.executable, __file__, "--to", out, "--models-only", id], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def make_moves(records: list[dict], out: Path, only_missing: bool = False) -> None:
    """The moves no battle plays, on bones in the proportions of pixel art."""
    for file, record in {moves_file(record): record for record in records}.items():
        if only_missing and (out / MOVES / file).exists():
            continue
        outfit = outfit_of(record["outfit"], PUBLIC)
        bones, library = grown(outfit.skeleton, [])[0], Glb(outfit.clips)
        write_moves(out / MOVES / file, bones.nodes, bones.root, lambda writer: clips_of(writer, bones.nodes, library, clips_for(record, played=False), KEYS_A_SECOND))


def make_held(records: list[dict], out: Path, only_missing: bool = False) -> None:
    """What is held, for pixel art: copies in plain colours of those painted with a picture, and those sculpted for it."""
    for model in {thing["model"] for record in records for thing in record["attached"]}:
        thing, copy = Glb(PUBLIC / model.lstrip("/")), out / PIXEL / HELD / Path(model).name
        if is_painted(thing) and not (only_missing and copy.exists()):
            write_plain(thing, copy)
    for look, manner in ((SCULPTED, FOR_BATTLE), (CLEAR_LOOK, CLEAR)):
        for name, parts in manner.held.items():
            path = out / look / HELD / f"{name}.glb"
            if not (only_missing and path.exists()):
                write_tool(parts(), path)


def main(wanted: list[str], out: Path, models_only: bool) -> None:
    records = json.loads(subprocess.run(["node", OUTFITS], check=True, stdout=subprocess.PIPE, text=True).stdout)
    chosen = [record for record in records if not wanted or record["id"] in wanted]
    if models_only:
        for record in chosen:
            print(make_figure(record, out))
        return
    make_folders(out)
    with ThreadPoolExecutor(AT_ONCE) as workers:
        for said in workers.map(partial(make_alone, out=out), [record["id"] for record in chosen]):
            print(said, flush=True)
    make_moves(records, out)
    make_held(records, out)
    write_made_from(chosen, out)
    if out == MODELS:
        subprocess.run(["node", OUTFITS, "--list"], check=True)


def write_made_from(made: list[dict], out: Path) -> None:
    """Notes what the figures just made were made from, beside those made before."""
    path = out / SCULPTED / MADE_FROM
    before = json.loads(path.read_text(encoding="utf8")) if path.exists() else {}
    path.write_text(json.dumps(dict(sorted((before | {record["id"]: record["outfit"] for record in made}).items())), indent=2) + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--to", type=Path, default=MODELS)
    asked.add_argument("--models-only", action="store_true", help="make these figures' models here, one after another, and nothing else")
    given = asked.parse_args()
    main(given.ids, given.to, given.models_only)
