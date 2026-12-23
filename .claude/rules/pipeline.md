# Pipeline: the Blender scripts

`pipeline/` holds what makes the game's 3D models: Blender scripts in `pipeline/blender/` and the files they start from in `pipeline/sources/` (each source with where it came from and its licence in a `sources.json` beside it; an AI-made one also with its model and prompt; a model imported in the editor has its licence and author in its record instead).

- Blender runs only Python, so these scripts are the one exception to "TypeScript only" (Michal chose this 2026-12-16): Python goes nowhere else in the repository.
- Nobody installs Python or Blender by hand. The content editor runs the scripts when its Generate button is pressed, with a private copy of Blender and MPFB that it downloads itself (`game/admin/blender/`).
- A script takes everything a model is made from as arguments (a spec, a shape's name, the output path) and knows no content: bodies, parts and looks are data the editor edits.
- What the scripts make is committed with the content that made it, as files of the game (`game/public/models/`).
- `pipeline/pixel/` makes the hex battle's pixel fighters, with NumPy and Pillow alone: `fighters.json` in `pipeline/sources/pixel-fighters/` says which figure, colours, build and moves each fighter type takes. The editor doesn't run it yet: run it by hand after a change there.
- Animations come from libraries others made (Quaternius's free Universal Animation Libraries, CC0), kept as downloaded and retargeted onto each body when it is made. Fighters made from a kit hold no clips: every fighter on one base body shares one file of them (`make_clips.py`), which each model names in its skeleton's glTF extras (`clips`, a path from the model's folder), and the viewer plays them on the fighter's bones by name. `clips.json` says which clips the game gets and under which names; a clip the game needs is a line there.
- `pipeline/trial/ready_figures.py` readies figures made elsewhere, rigged and animated, for the trial battle (`docs/design/hex-battle.md`); `pipeline/sources/trial-figures/` says which and where their originals are. Run it by hand.
