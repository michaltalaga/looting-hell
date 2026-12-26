"""Has FLUX draw figures over their guides, on tAIverns (`.claude/rules/taiverns.md`)."""
import json
import subprocess
from dataclasses import dataclass
from pathlib import Path

from sides import SHEET

MODEL = "flux-3-image-klein"
LICENCE = "FLUX Kommunity licence: commercial use while revenue is under $5M"
PROMPT = (
    "Redraw this one grim fighter, shown from the front, the left side, the back and the right side, as large hand-made pixel art sprites for a dark fantasy game of the 1990s, "
    "drawn by a master pixel artist. The same person in all four, same pose with the arms held out from the body, same proportions, same clothes, hair, hat and gear, each at exactly "
    "the same place and size in the picture, whole from the top to the boots. Visible square pixels, clean clusters of flat colour, about forty colours, no blur and no gradients. "
    "Strong warm light from the upper front, deep shadows in the folds, dark outline round each figure. Expressive scowling face with closed mouth and clearly drawn eyes. "
    "Rusty iron, stained leather, frayed cloth. Plain flat grey background, no ground, no shadow on the ground, no text."
)
WAIT = 7200
"""How long to wait for the drawings, in seconds: other jobs may be in line before them."""


@dataclass(frozen=True)
class Drawings:
    job: str
    pictures: list[Path]


def drawn_over(guides: list[Path], seed: int, loot: Path) -> Drawings:
    """One drawing for each guide, in their order, all made by one job."""
    todos = [{"files": [str(guide)], "input": {"seed": seed, "width": SHEET[0], "height": SHEET[1], "prompt": PROMPT}} for guide in guides]
    asked = {"kind": "image.edit", "model": MODEL, "tags": ["looting-hell", "drawn-look"], "folder": str(loot), "waitSeconds": WAIT, "todos": todos}
    said = json.loads(subprocess.run(["taiverns", "mcp", "call", "run_job", "--args", json.dumps(asked)], check=True, stdout=subprocess.PIPE, text=True).stdout)
    pictures = sorted((loot / said["id"]).glob("todo-*.png"), key=lambda path: int(path.stem.split("-")[1]))
    if len(pictures) != len(guides):
        raise RuntimeError(f"{len(pictures)} of {len(guides)} drawings came back: {said.get('error') or said['state']}")
    return Drawings(said["id"], pictures)
