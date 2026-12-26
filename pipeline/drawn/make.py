"""Has an AI draw the content's dressed figures on their 3D models, for the look that shows fighters so (`docs/design/drawn-look.md`):
FLUX redraws a picture of each from four sides, and that is laid back onto the model `pipeline/dressed/` made for ordinary 3D.

Usage: python make.py [--seed <number>] [id ...]

With no ids, it draws those without a drawing and those that look otherwise since; where only the moves of a model changed,
the drawing it has is laid on again. It draws the ones it is given again in any case. A figure whose model is deleted from
`drawn/` is shown in ordinary 3D. The drawings are kept in `pipeline/sources/drawn-figures/`. Needs bpy, NumPy, SciPy and Pillow, Node, and tAIverns.
"""
import argparse
import hashlib
import json
import subprocess
import sys
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from itertools import batched
from pathlib import Path
from tempfile import mkdtemp

REPOSITORY = Path(__file__).parent.parent.parent
sys.path.insert(0, str(REPOSITORY / "pipeline" / "pixel"))
from PIL import Image

from glb import Glb

from ask import LICENCE, MODEL, PROMPT, drawn_over
from lay_on import DrawingSlipped, laid_on
from repaint import further_moves_of, write_repainted
from sides import Figure

MODELS = REPOSITORY / "game" / "public" / "models" / "trial" / "dressed"
SMOOTH, SCULPTED, DRAWN = MODELS / "smooth", MODELS / "sculpted", MODELS / "drawn"
"""The models for ordinary 3D and those sculpted for pixel art, which name the file of the moves that no battle plays."""
SOURCES = REPOSITORY / "pipeline" / "sources" / "drawn-figures"
RECORD = SOURCES / "sources.json"
OUTFITS = REPOSITORY / "game" / "tools" / "figures" / "outfits.ts"
QUALITY = 92
"""Of the drawings kept."""
AT_ONCE = 2
IN_ONE_JOB = 6
"""More would keep others' jobs waiting, and lose more when one fails."""
FIRST_SEED = 21


def main(wanted: list[str], seed: int) -> None:
    record = json.loads(RECORD.read_text(encoding="utf8")) if RECORD.exists() else {}
    for folder in (DRAWN, SOURCES):
        folder.mkdir(parents=True, exist_ok=True)
    figures = sorted(path.stem for path in SMOOTH.glob("*.glb"))
    chosen = wanted or [id for id in figures if record.get(f"{id}.webp", {}).get("looks") != _looks(id)]
    for id in figures if not wanted else []:
        if id not in chosen and record[f"{id}.webp"]["model"] != _mark(id):
            lay(id, Image.open(SOURCES / f"{id}.webp"), record[f"{id}.webp"]["places"])
            _keep(record, id, {"model": _mark(id)})
    slipped = [id for few in batched(chosen, IN_ONE_JOB) for id in draw(few, seed, record)]
    if slipped:
        sys.exit(f"Not drawn over their models, so try another --seed: {' '.join(slipped)}")


def draw(ids: Sequence[str], seed: int, record: dict) -> list[str]:
    """Has these figures drawn and makes their models; tells which of the drawings don't lie over the model, and leaves those figures as they were."""
    work = Path(mkdtemp(prefix="drawn-"))
    with ThreadPoolExecutor(AT_ONCE) as workers:
        places = list(workers.map(lambda id: _guided(id, work), ids))
    drawings = drawn_over([work / f"{id}.png" for id in ids], seed, work / "loot")
    slipped = []
    for id, picture, at in zip(ids, drawings.pictures, places):
        try:
            lay(id, Image.open(picture), at)
        except DrawingSlipped as fault:
            print(f"{id}: {fault} ({picture})", flush=True)
            slipped.append(id)
            continue
        Image.open(picture).convert("RGB").save(SOURCES / f"{id}.webp", quality=QUALITY)
        _keep(record, id, {"by": "tAIverns", "drawnBy": MODEL, "kind": "image.edit", "licence": LICENCE, "prompt": PROMPT, "seed": seed, "job": drawings.job, "places": at, "looks": _looks(id), "model": _mark(id)})
    subprocess.run(["node", OUTFITS, "--list"], check=True)
    return slipped


def lay(id: str, drawing: Image.Image, places: dict) -> None:
    """Makes a figure's model from its drawing."""
    figure = Figure(SMOOTH / f"{id}.glb")
    write_repainted(figure.model, laid_on(figure, drawing, places), further_moves_of(Glb(SCULPTED / f"{id}.glb")), DRAWN / f"{id}.glb")
    print(f"{id}: {(DRAWN / f'{id}.glb').stat().st_size // 1024} KB", flush=True)


def _guided(id: str, work: Path) -> dict:
    """Draws a figure's guide in a process of its own: Blender keeps one scene in a process."""
    said = subprocess.run([sys.executable, Path(__file__).parent / "guide.py", SMOOTH / f"{id}.glb", work / f"{id}.png"], check=True, stdout=subprocess.PIPE, text=True).stdout
    return json.loads(said.splitlines()[-1])


def _keep(record: dict, id: str, noted: dict) -> None:
    """Notes what a figure's drawing was made from."""
    record[f"{id}.webp"] = record.get(f"{id}.webp", {}) | noted
    RECORD.write_text(json.dumps(dict(sorted(record.items())), indent=2) + "\n", encoding="utf8", newline="\n")


def _mark(id: str) -> str:
    """Tells one version of a figure's 3D model from another."""
    return _short((SMOOTH / f"{id}.glb").read_bytes())


def _looks(id: str) -> str:
    """Tells how a figure looks, whatever moves its model has."""
    figure = Figure(SMOOTH / f"{id}.glb")
    shapes = [part.tobytes() for _, mesh in sorted(figure.meshes.items()) for part in (mesh.points, mesh.uvs, mesh.triangles)]
    return _short(b"".join([*shapes, figure.model.picture(0).tobytes()]))


def _short(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()[:16]


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    asked.add_argument("ids", nargs="*")
    asked.add_argument("--seed", type=int, default=FIRST_SEED)
    given = asked.parse_args()
    main(given.ids, given.seed)
