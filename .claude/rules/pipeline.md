# Pipeline: the Blender scripts

`pipeline/` holds what makes the game's 3D models: scripts, and the files they start from in `pipeline/sources/`, each with where it came from and its licence in a `sources.json` beside it, an AI-made one also with its model and prompt. What each folder makes, and how to call it, is in its scripts' first lines.

- **Blender runs only Python, so these scripts are the one exception to "TypeScript only"** (Michal, 2026-12-16): Python goes nowhere else in the repository, and nobody installs it or Blender by hand (`content-editor.md`).
- **Run `npm run ci:pipeline` in `game/` before pushing a changed script** (lint, types, tests; three minutes). It has no Blender: whether a change leaves models as they were is seen only by making some before and after, as the files come out the same to the byte.
- **A script knows no content**: it takes everything a model is made from as arguments.
- **What the scripts make is committed with the content that made it**, and only what is out of date is made again.

## After a change, run

By hand, with the ids of some or without for all:

| After a change to | Run |
| --- | --- |
| a dressed figure, a wardrobe piece or a battle's move | `python pipeline/dressed/make.py` (15 minutes for all) |
| a move, or once `wardrobe/make.py` or `blender/make_clips.py` has written the clips afresh | `python pipeline/handling/make.py` |
| a prop; for a house's plan `python pipeline/scenery/record.py <id>` first | `python pipeline/scenery/make_all.py` |
| a model of the camp | `python pipeline/camp/make.py` |
| a creature | `python pipeline/creatures/make.py` |
| a figure for the trial battle made elsewhere | `pipeline/trial/ready_figures.py`, then `more_moves.py` |
| the model of a fighter, a weapon or a relic | `npm run bake:pictures` in `game/` |
| the quill's letters, missions' pictures, their board, the map of Hell | `npm run bake:font`, `bake:missions`, `bake:board`, `bake:map` |

## What to keep to

- **A new piece, creature or prop is made for pixel art alone** (`one-look.md`), and has to read at 60 pixels and from near (`docs/design/pixel-fighters.md`).
- **A model for the battle holds only the moves a battle plays**, as players download it; the rest are in a file beside it.
- **A move that the library lacks** is a few moments in `pipeline/handling/` that say where hands, weapon, back and feet are; the game goes by the moments and measures of some, so change those on both sides.
- **A model leaves out its water, blood or pitch**: the game draws it.
- **How a building goes up, which cloth the wind moves and where things may stand in it** is written into its model by the pipeline, so a new building needs no code for it: a model for each level, and its line in `campBuildings.json`.
- **A drawing with an edge cut off is no picture for a mission**: it stands free on bare paper.
