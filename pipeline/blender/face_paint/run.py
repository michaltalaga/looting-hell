# Paints a fighter from a short spec, end to end:
#   shape the MPFB body as its species (shapes.py) -> render guides -> for each sheet (the head, then the
#   whole body with the chosen head as its reference) FLUX paints every view in one picture, one per seed,
#   and the fit check keeps the best -> project all views onto one texture -> before/after renders.
# Each step is skipped when its output is already there, so a run can be repeated after a change.
# Usage: python run.py <spec.json> <work dir>   (the work dir is scratch, outside the repository)
import json, os, re, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PYTHON = sys.executable
LOOT = "/tmp/taiverns-loot"
SIDES = ["front", "left", "right", "back"]   # laid out two by two in a sheet
BACKGROUND = (221, 219, 216)   # the concept art's light grey
WAIT_SECONDS = 1500
SUBJECT = {"head": "sculpted head", "body": "sculpted figure, its whole body"}

REPOSITORY = os.path.normpath(f"{HERE}/../../..")
spec = json.load(open(sys.argv[1]))
work = sys.argv[2]
# The fighter's model is named from the repository's root, a reference picture from the spec's own folder.
spec["fighter"] = os.path.join(REPOSITORY, spec["fighter"])
if spec.get("reference"):
    spec["reference"] = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), spec["reference"])
mode = spec.get("mode", "head")
sheets = ["head", "body"] if mode == "body" else ["head"]
os.makedirs(work, exist_ok=True)


def step(name, done, *cmd):
    if os.path.exists(done):
        print(f"{name}: already done")
        return
    print(f"{name}...", flush=True)
    result = subprocess.run([PYTHON, "-I", *cmd], capture_output=True, text=True)
    if result.returncode or "Traceback" in result.stderr + result.stdout:
        sys.exit(f"{name} failed:\n{result.stdout[-3000:]}\n{result.stderr[-3000:]}")


def views_of(sheet):
    return [f"{sheet}-{side}" for side in SIDES]


def flatten_guides():
    for sheet in sheets:
        for view in views_of(sheet):
            im = Image.open(f"{work}/guide-{view}.png")
            if im.mode == "RGBA":
                bg = Image.new("RGBA", im.size, (*BACKGROUND, 255))
                Image.alpha_composite(bg, im).convert("RGB").save(f"{work}/guide-{view}.png")


def guide_sheet(sheet):
    size = spec.get("sheet", 1024)
    cell = size // 2
    image = Image.new("RGB", (size, size))
    for i, view in enumerate(views_of(sheet)):
        image.paste(Image.open(f"{work}/guide-{view}.png").convert("RGB").resize((cell, cell), Image.LANCZOS), ((i % 2) * cell, (i // 2) * cell))
    path = f"{work}/guide-sheet-{sheet}.png"
    image.save(path)
    return path


def prompt(sheet, reference):
    description = spec["description"] + (f", {spec['bodyDescription']}" if sheet == "body" and spec.get("bodyDescription") else "")
    who = f"the character in the second picture: {description}" if reference else description
    return (f"This character sheet shows the same {SUBJECT[sheet]}, four times: from the front, from its left side, from its right side and from behind. "
            f"Repaint all four as the same character, {who}. The same colours, skin and markings in all four views. "
            "Keep every figure exactly as in the first picture: the same pose, size, position and outline in each of the four panels. "
            f"Plain light grey background, nothing else, no text. {spec['style']}.")


def paint(sheet, guide, reference):
    """One FLUX job, one todo per seed; returns the paintings' paths."""
    done = f"{work}/candidates-{sheet}.json"
    if os.path.exists(done):
        return json.load(open(done))
    size = spec.get("sheet", 1024)
    files = [guide] + ([reference] if reference else [])
    todos = [{"input": {"prompt": prompt(sheet, reference), "negativePrompt": spec.get("negative", ""), "seed": seed, "width": size, "height": size},
              "files": files} for seed in spec["seeds"]]
    job = {"kind": "image.edit", "model": spec.get("model", "flux-3-image-klein"), "todos": todos,
           "tags": ["looting-hell", f"face-paint-{spec['name']}"], "folder": LOOT, "waitSeconds": WAIT_SECONDS}
    print(f"painting the {sheet}: {len(todos)} candidates...", flush=True)
    result = subprocess.run(["taiverns", "mcp", "call", "run_job", "--args", json.dumps(job)], capture_output=True, text=True)
    posted = re.search(r"Posted ([0-9a-f-]{36})", result.stdout + result.stderr)
    if result.returncode or not posted:
        sys.exit(f"painting failed:\n{result.stdout[-2000:]}\n{result.stderr[-2000:]}")
    folder = f"{LOOT}/{posted.group(1)}"
    paths = [f"{folder}/todo-{i + 1}.png" for i in range(len(todos))]
    missing = [p for p in paths if not os.path.exists(p)]
    if missing:
        sys.exit(f"the job's loot is missing: {missing}")
    json.dump({"job": posted.group(1), "seeds": spec["seeds"], "paths": paths}, open(done, "w"), indent=1)
    return json.load(open(done))


def best_of(sheet, candidates):
    done = f"{work}/fit-{sheet}.json"
    if not os.path.exists(done):
        result = subprocess.run([PYTHON, "-I", f"{HERE}/fit.py", work, ",".join(views_of(sheet)), *candidates["paths"]], capture_output=True, text=True)
        if result.returncode:
            sys.exit(f"fit check failed:\n{result.stderr[-2000:]}")
        open(done, "w").write(result.stdout)
    fit = json.load(open(done))
    print(f"fit of the {sheet}:", ", ".join(f"{os.path.basename(s['sheet'])} {s['fit']}" for s in fit["scores"]))
    return fit["best"]


def split(sheet, path):
    im = Image.open(path).convert("RGB")
    cell = im.width // 2
    for i, view in enumerate(views_of(sheet)):
        im.crop(((i % 2) * cell, (i // 2) * cell, (i % 2 + 1) * cell, (i // 2 + 1) * cell)).save(f"{work}/paint-{view}.png")


if spec.get("show") is not None:
    json.dump(spec["show"], open(f"{work}/show.json", "w"))
step("shape and bake", f"{work}/views.json", f"{HERE}/views.py", spec["fighter"], work, spec.get("shape", "human"), mode)
step("guides", f"{work}/features-{sheets[-1]}-back.png", f"{HERE}/guides.py", work)
flatten_guides()
chosen = {}
for sheet in sheets:
    # The body is painted after the head, with the chosen head as its reference, so the two agree.
    reference = chosen.get("head") if sheet == "body" else spec.get("reference")
    chosen[sheet] = best_of(sheet, paint(sheet, guide_sheet(sheet), reference))
    split(sheet, chosen[sheet])
views = [f"{v}={work}/paint-{v}.png" for sheet in sheets for v in views_of(sheet)]
step("project", f"{work}/texture.png", f"{HERE}/project.py", work, f"{work}/texture.png", *views)
os.makedirs(f"{work}/renders", exist_ok=True)
for framing in sheets:
    step(f"render {framing} before", f"{work}/renders/{framing}-before-000.png", f"{HERE}/renders.py", work, "before", f"{work}/renders/{framing}-before", framing)
    step(f"render {framing} after", f"{work}/renders/{framing}-after-000.png", f"{HERE}/renders.py", work, f"{work}/texture.png", f"{work}/renders/{framing}-after", framing)
print("RUN DONE")
