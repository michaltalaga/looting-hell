# Assets: fighters, props and terrain types

Status: in use, 16 December 2026. What the content editor writes and the game reads to draw fighters and generate battlefields. The editor's collections (`game/admin/lootingHell/`) are the full field lists; this note gives what the code can't: units, axes, and how the parts fit together.

## Units and axes

- Lengths are metres. A fighter is about 1.75 m tall.
- Models are glTF binaries (`.glb`), +Y up, the front facing +Z, as Babylon loads them.
- A model's name is its record's id: `game/public/models/<collection>/<id>.glb`. Beside each folder's models, `made.json` says what each was made from; a record with no line there has no model yet.

## Fighters

A fighter type's `look` (in its warband's file) names a body, a skin colour, its clothes' colours and the parts it holds, wears and carries.

- **Bodies** (`content/bodies/`): one model each, made by MPFB from the record's sliders. It holds the meshes `body`, `head`, `eyes`, `stump` and one per layer of clothing (`shirt`, `trousers`, `skirt`, `breastplate`, `boots`), a skeleton with the sockets `socket_hand_r`, `socket_hand_l`, `socket_head` and `socket_back`, and the clips `idle`, `walk`, `attack` and `death`.
- **Assembling one:** show `body`, the clothes the look gives a colour to (tinted with it, as is the skin on `body`, `head` and `stump`), and either `head` and `eyes` or, when the look gives a head part or none, `stump`. Each part hangs at its socket with no transform of its own.
- **Parts** (`content/parts/`): rigid models whose origin is the grip (in a hand) or the point that sits on the socket.

## Props

`content/props/<id>.json`: a thing that stands on a battlefield.

- `size` (`width`, `depth`, `height`) is what the rules use: the footprint fighters walk round, and the height that blocks sight.
- The model's origin is the bottom centre of its footprint. Scale it uniformly so its height is `size.height`. Placeholder models are built at that size already.
- `kind` lets a generator choose (houses in rows, trees scattered); `cover` and `blocksMovement` are for the rules; `glow` is a light's colour, or null.

## Terrain types

`content/terrains/<id>.json`: a kind of battlefield, from which the game generates each one.

- `layout` names the generator (`open`, `street`, `cave`); a new layout is a new generator in the game.
- `size` is the board in metres, `ground` its colour, and `mood` the sky, the fog and how dark it is (0 to 100).
- `props` are rules: a prop, how many (`count.min` to `count.max`), and where (`scatter`, `edges`, `rows` along the layout, or `clusters`). What each place means is the layout's to decide.

## Where models come from

Each model is made in the editor by Generate, from a placeholder shape (Blender scripts in `pipeline/blender/`), and soon from a ready model imported with its licence, or from a prompt by tAIverns. Only sources the setting allows (public domain or credit-only licences, `setting-looting-hell.md`) are imported.
