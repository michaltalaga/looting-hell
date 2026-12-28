"""Makes the grim props the content names, several at once, and notes in made.json what each was made from, as the content editor does.

Usage: python make_all.py [<prop id>...]
Without ids it makes those that have no model yet, or whose shape or size changed since.
"""
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
GAME = HERE.parent.parent / "game"
CONTENT, MODELS = GAME / "src/themes/lootingHell/content/props", GAME / "public/models/props"
AT_ONCE = 2
"""How many are made at a time: each keeps several processors busy."""


def made_from(record: dict) -> dict:
    return {"shape": record["shape"], "size": record["size"]}


def make(record: dict) -> str:
    """Makes one prop's model and gives the line its script ends with."""
    size = [str(record["size"][way]) for way in ("width", "depth", "height")]
    done = subprocess.run([sys.executable, str(HERE / "make.py"), record["shape"], *size, str(MODELS / f"{record['id']}.glb")], capture_output=True, text=True, check=False)
    report = next((line for line in done.stdout.splitlines() if line.startswith("REPORT ")), None)
    if done.returncode or not report:
        raise SystemExit(f"{record['id']}: {done.stderr[-2000:]}")
    return f"{record['id']} {report}"


def main(wanted: list[str]) -> None:
    listing = MODELS / "made.json"
    made = json.loads(listing.read_text())
    records = [record for file in sorted(CONTENT.glob("*.json")) if (record := json.loads(file.read_text())).get("shape", "").startswith("grim_")]
    chosen = [record for record in records if (record["id"] in wanted if wanted else made.get(record["id"]) != made_from(record))]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        for line in pool.map(make, chosen):
            print(line, flush=True)
    made.update({record["id"]: made_from(record) for record in chosen})
    listing.write_text(json.dumps(dict(sorted(made.items())), indent=2) + "\n")


if __name__ == "__main__":
    main(sys.argv[1:])
