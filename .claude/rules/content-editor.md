# Content editor

Content a designer tunes (warbands and their fighter types, stats, costs, equipment, abilities) is data, in JSON files under `game/src/themes/<theme>/content/`, never in code. It is edited with the content editor: `npm run admin` in `game/` opens it on localhost.

- The editor runs only on a developer's own machine. It is never built or deployed: it writes the files in the checkout, which are committed like code. `wrangler.builds.jsonc` keeps `game/admin/` from deploying.
- `game/admin/editor/` knows no game. What it edits comes from a provider (`game/admin/lootingHell/`): the stats come from the ruleset, and content is checked with the game's own theme check before it is saved. A new kind of content is a new collection in the provider, not a change to the editor.
- It is a work tool, not a game screen, so `game-ui.md` doesn't apply to it.
- A new warband needs its line in the theme, so it is added in code; after that, its numbers are edited in the editor.
- How fighters look is content too: bodies (sliders that MPFB builds a human from), parts (weapons, hats, things carried) and each fighter type's look (its body, skin, clothes and parts). Their 3D models are made by the pipeline's Blender scripts (`pipeline.md`) when Generate is pressed, written to `game/public/models/` and committed with the content. Each folder's `made.json` says what each model was made from, so the editor shows when one is out of date.
- Battlefields are content too: props (houses, trees, lamps, rocks) with their size and model, and terrain types, from which the game generates each battlefield. `docs/design/assets.md` gives their units and axes.
- The editor's 3D views show what the game will assemble at runtime: one body model per body, parts hung at its bones, clothes shown and coloured by the look; a prop beside a man for scale. They are panels the provider gives beside a record (`RecordPanel`); the generic stage in `game/admin/stage/` knows no game either.
- Which Blender runs: by default the editor's own copy, downloaded with MPFB on first use into the user's cache (`%LOCALAPPDATA%\looting-hell\tools` on Windows). `BLENDER` names an installed Blender to use instead. `ADMIN_BLENDER_COMMAND` names a Python with the `bpy` module (with `ADMIN_BLENDER_RESOURCES` where MPFB is): a cloud session uses it, and the browser tests point it at a stand-in.
