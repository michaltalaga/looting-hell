# Content editor

Content a designer tunes (warbands, fighter types, stats, costs, equipment, abilities, places) is data, in JSON files under `game/src/themes/<theme>/content/`, never in code. It is edited with the content editor: `npm run admin` in `game/`, or beside the game at `/admin/` with `npm start`.

- **It runs only on a developer's own machine**, never built or deployed (Michal). It writes files in the checkout, which are committed like code.
- **`game/admin/editor/` and `game/admin/stage/` know no game.** What they edit and show comes from a provider (`game/admin/lootingHell/`). A new kind of content is a new collection there, a new kind of field a `FieldKind` in `editor/view/kinds/`.
- **What the editor lets be saved, the game must start with**: Michal deletes and changes things there freely. So a file the editor doesn't edit, and a saved game, may name a fighter type that is gone: that is passed over, never an error. What does stop the game is a problem in the theme check, which runs before a save.
- **Not in the editor yet**: missions, the map of Hell, the dog's finds, the economy, who turns up in the camp and what they ask for, what goes on at each building. A new warband and a new villager begin in code, then are edited here.

## Its screens

It is a work tool, not a game screen, so `game-ui.md` doesn't apply.

- **A page shows the thing itself and the few choices a person makes** (Michal, 2026-12-18). What seldom changes goes under Advanced, how a thing is made in the fold beside it, what code owns is `hidden`.
- **A warband's concept art is the main thing on its page**, and its colours are taken from the picture, never typed (Michal, 2026-12-19).
- **The menu is three groups that unfold.** A new collection gets its line under the one it belongs to (`menu.ts`), never a new top-level entry.
- **A page fits its window**; only a long list scrolls, inside its own box (Michal, 2026-12-24).
- **It shows what is current** (Michal, 2026-12-24). He looks there for whatever was made last, so a new model or sound gets its page in the same work. What is out of date is put away (`putAway`), its files kept; that needs no question, only telling him.
- **A thing is shown as the game draws it, by the game's own code**, never by an imitation. A way into a preview is plain to see (a magnifying glass on the line).
- **Moves are buttons, only those the thing really has**, on a ground lighter than the page (Michal, 2026-12-24).
- **Edits wait until Save**, for all pages at once.
- **A new item is picked by a picture of what it starts as**, never by a name typed into an empty box (Michal, 2026-12-24). A copy takes over the whole item, never a list of its fields.

## Fighters

- **A fighter is dressed mostly at its 3D view**, and in the details too, the two always the same (Michal, 2026-12-24): one editor for a field, wherever it shows.
- **Anything that can be dressed goes through one mechanism** (`docs/design/assets.md`, "Dressed figures"): a new body is an entry in `wardrobe/bodies.ts`, and nothing else asks which body it is.
- **What a figure holds and wears as armour is its `equipment`, kept nowhere else.** Whatever shows such a figure takes `equippedFigure`. A weapon names the part it is held as, or it can't be saved.
- **An ability works in battle by a kind of trait** the rules know (`game/src/rules/battle/traits/`): a new kind is a file there, its line in `traitKinds.ts` and its words in `admin/lootingHell/traits.ts`. One with none of it is only words on a card.
- **The Edit button on a fighter's card in the camp** is there only where the editor runs beside the game (Michal, 2026-12-25: switching between the two annoyed him). That server never updates an open page by itself, or a file saved during a battle would throw the player out.

## Making models

- **After a save the editor makes the models that changed by itself.** Then run `npm run bake:pictures` and commit all of it. What figures share is made only where it is missing, as a model made again on another computer differs by a few bytes.
- **Tries stay in the user's cache, never committed**; only the one used goes into the checkout, with what it was made from (`made.json`, `pipeline/sources/`).
- **AI jobs go to tAIverns** (`TAIVERNS_URL` in `game/.env.local`, never committed); `ADMIN_AI_COMMAND` names a stand-in, as the browser tests do.
- **Blender is the editor's own copy**, downloaded on first use, or the one `BLENDER` names. In a cloud session that download is blocked: set `ADMIN_BLENDER_COMMAND` to a Python with the `bpy` module.
