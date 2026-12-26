# Assets: fighters, props and terrain types

Status: in use, 16 December 2026. What the content editor writes and the game reads to draw fighters and generate battlefields. The editor's collections (`game/admin/lootingHell/`) are the full field lists; this note gives what the code can't: units, axes, and how the parts fit together.

## Units and axes

- Lengths are metres. A fighter is about 1.75 m tall.
- Models are glTF binaries (`.glb`), +Y up, the front facing +Z, as Babylon loads them.
- A model's name is its record's id: `game/public/models/<collection>/<id>.glb`. Beside each folder's models, `made.json` says what each was made from; a record with no line there has no model yet.

## Fighters

A fighter type's `look` (in its warband's file) names a body, a skin colour, its clothes' colours and the parts it holds, wears and carries.

- **Bodies** (`content/bodies/`): one model each, made by MPFB from the record's sliders. It holds the meshes `body`, `head`, `eyes`, `stump` and one per layer of clothing (`shirt`, `trousers`, `skirt`, `breastplate`, `boots`), a skeleton with the sockets `socket_hand_r`, `socket_hand_l`, `socket_head` and `socket_back`, and the clips `idle`, `walk`, `attack` and `death`.
- **Assembling one:** show `body`, the clothes the look gives a colour to (tinted with it, as is the skin on `body`, `head` and `stump`), and either `head` and `eyes` or, when the look gives a head part or none, `stump`. Each part hangs at its socket, placed by its `fit`.
- **Parts** (`content/parts/`): rigid models whose origin is the grip (in a hand) or the point that sits on the socket. `length` is the part's longest side in metres. `fit` places it at its socket: `turn` in degrees about the socket's own x, y and z, then `offset` in metres along them; zeros for most placeholders, which are built in place. A hand swings toward its socket's -x: turn what strikes, such as a blade's edge, that way. The fit is applied when the fighter is assembled, never baked into the model.

## Dressed figures

A figure put together from the wardrobe, asked for by Michal on 23 December 2026 in place of making each of Mad Meg's band whole. A fighter type's is kept in the fighter type itself, `figure` in `content/warbands/<id>.json`, since Michal wants a fighter composed in its warband from a bare model (24 December 2026); those ready for foes and the trial battle are files of their own, `content/figures/<id>.json`, until he decides where foes are composed. One bare woman, one bare man and one bare skeleton (Michal, 24 December 2026: a skeleton is dressed as people are, and the nailed one is a dressed one), everything else on them a piece of its own, in a grim style (Trench Crusade, Diablo), at 7,000 to 8,000 triangles, at most 10,000. Missions and the trial battle (`hex-battle.md`) draw them by the figure's `id`, which no two share.

- Dressing knows no human shape (Michal, 24 December 2026: whatever may be dressed one day, a dog in a vest too, goes through the one mechanism). A body says itself what it is: its colour, its regions, what it wears and in which sections, what it holds things in, and its moves (`game/admin/lootingHell/wardrobe/bodies.ts`; `pipeline/wardrobe/bodies.py` for how its models are made). The editor's page, the battle models, both looks and the camp follow from that. So a dog to dress is an entry in each, its skin and its vest sculpted, and no change anywhere else; tried so on the hellhound with a vest. A creature that nothing is put on stays a creature (`pipeline/creatures/`): a fighter may be one, chosen as its model like any other, and its battle models are the creature's own.
- Each piece is a model per build, `game/public/models/wardrobe/<build>/<piece>.glb`, skinned to the bones of that build's body, so it is worn by making its bones follow the body's of the same names. `body.glb` names the moves they share (`clips.glb`) the way made fighters do. What is held is one model for all, under `held/`: kitchen things sculpted anew, and the plain tools and weapons above that figures carry painted to match.
- The skeleton is a third build: a man's bones and moves, leaner and stooping. Clothes are cut to it as to the others, off a clay that holds all its bones, so none pokes through. It alone may go bare, and has a few pieces of its own (a nailed skull, rags, irons); it can't wear hair, a beard or a living head. The editor offers each build only what it can wear, and keeps a choice it can't for when the build changes back.
- Meshes named `skin…` take the figure's skin colour, or its bones', `dyed…` the colour of the slot, others neither. Colours are as a colour picker shows them, so turn them into linear light first.
- Clothes leave out what they cover: the body's skin is a mesh for each region, and hair is a crown and its lengths. Skin left under clothes would poke through them.
- Every piece for the woman and the man has the shape `stout`, from lean (0) to stout (1); set them all alike.
- Head and body are cut from one neck, along a ring at its foot that every head shares, so any head fits any body it may go on with no seam: each is lit, painted and bent as if it had never been cut, and the head runs on a little under the body's skin.
- Hair and masks are shaped to human heads; hats sit on a skull too. A scar goes on any head with skin: it is cut into the skin, so each such head has a second model with it, worn in its place.
- Hands stay closed in every move, and the hand sockets lie in the hollow of the fist, not in the palm as on the bodies they come from.
- Moves are made for another body, slimmer and wearing nothing, so one lying or kneeling would be in the ground by as much as a figure is thicker. The game measures each figure as it is dressed and lifts it by that much wherever a move needs it, as the editor does. So a new garment, body or move needs no numbers of its own; `bodiesLieOnTheGround.test.ts` checks every fighter in every look.
- For the same reason a stout or thickly dressed figure's hands and forearms, and the shafts of what it holds, would be in its belly and skirts. So the game also measures the outside of each figure as it is dressed and, in every frame, moves its elbows and hands just out of it, as the editor does. The hands stay turned as the move has them, and two hands on one weapon move together. Moves of their own for wide bodies would mean a set of clips for every build and garment. `armsStayOutside.test.ts` checks every fighter in both looks.
- How a figure moves follows from what it holds, a person in the right hand: each part held in a hand says how it is used (stabs, chops, swings, a two-handed sword, a pole weapon, a long gun), and each of those has its own moves, both hands on what takes both. A blow lands where the weapon is furthest forward, once in each move, since that is how the game finds when it lands; it starts and ends as the figure stands idle, and the hips stay over their spot.
- A lasting injury is seen on a fighter for good (Michal, 25 December 2026), everywhere the game draws them: a patch over a lost eye, a peg for a smashed leg, a hand bound in bloody rags. What each looks like, and that nobody limps, is Claude's choice. Each is a piece of the wardrobe that the injury puts on, never one to choose; a patch is cut to each head, since heads differ, and a body says which it has. A figure's battle models hold all of them, and the game shows those that the fighter has, so an injury needs no model of its own and nothing to load. A new lasting injury in the rules is a piece in both wardrobes, a line in the editor's `people.ts` and one in the game's `INJURY_MARKS`; without them it just isn't seen. Creatures show none.
- Nobody stands in step with the others (Michal, 25 December 2026: everybody breathed at the same moment). Each fighter begins at a moment of its own, set well apart from those of the rest of its band, and goes at a pace of its own. Between breaths it shifts its weight or looks round, its weapon with it. Each of these starts and ends as the figure stands idle, so any may follow any, in camp and in battle alike; `standingJoins.test.ts` checks it. One more such thing to do is a move of the pipeline (`pipeline/handling/standing.py`) and its name in the game's `standing.ts`.
- For a battle, `pipeline/dressed/` makes of each figure a model for ordinary 3D, its pieces as they are joined into one, and one for pixel art, a single skin of 1,200 triangles with a bigger head, hands and feet and a few flat colours, sculpted from shapes that each piece has for that, so that it reads at sixty pixels. (A third, cut down by script from the first, stays to compare.) They are made again from the content by one command after a piece or a figure changes.

## Props

`content/props/<id>.json`: a thing that stands on a battlefield.

- `size` (`width`, `depth`, `height`) is what the rules use: the footprint fighters walk round, and the height that blocks sight.
- `footing` is the ground it stands on, where that is less than its size, such as a tree's trunk: only there can nobody walk. A model much slimmer at the ground than its size, or lying askew in it, needs one, and `propsStandOnTheirHexes.test.ts` fails without it. What fighters walk through (grass, reeds, bones) has `blocksMovement` off instead.
- The model's origin is the bottom centre of its footprint. Scale it uniformly so its height is `size.height`. Placeholder models are built at that size already.
- `kind` lets a generator choose (houses in rows, trees scattered); `cover` and `blocksMovement` are for the rules; `glow` is a light's colour, or null.
- `hasFront` marks what is made to be looked at from the front (a face, an oven's mouth, a gallows): placed freely, it faces the board's near side, where the player's camera starts, and is never turned another way.
- `fires` are where flames burn on it, in the colour of its glow: red as fire, green as a soul's. A thing that glows without any only shines, as a pool of lava does.
- `liquids` are the water, clean or dirty, blood or pitch in it. The model leaves them out, or holds only a still surface under them, as the game draws them itself, moving, the same way everywhere (battles in every look, the camp's stream, the editor). Pieces of a river laid in one line are one stream from side to side of the board: deep where a piece stands, a shallow ford in every gap, falling off the slab where it ends. A river never begins on open ground (Michal, 25 December 2026): it pours out of a spring, or it runs in from beyond the board.
- `lineStart` names what a line of this prop begins with (`across`, below), such as the spring a river runs out of.
- The pixel battle paints a model by its materials' names, each a tile (`SURFACE_TILES`); some, such as lava and coals, shine by themselves. A model that brings a picture of its own keeps it.
- Ordinary things (cottages, fences, trees) are made a second time in the dressed figures' grim style (Michal, 23 December 2026), sculpted in code with worn, stained surfaces: `grim-<id>` beside `<id>`. He wants the plain ones kept, so both stay in the files; the editor shows them as one entry, the grim one in full quality and the plain one as its pixel art. The trial battle's 3D look, and its pixel looks when it is grimdark, draw the grim one wherever there is one, at the plain one's place and with its lights; everything else, pixel art first, draws the plain ones.
- Hell's props are meant for figures too (Michal, 22 December 2026: people may be cooked, caged and impaled there): the cage a fighter fits in, the cauldron, the stakes, the wheel and the rack are empty, and as large as a fighter needs.

## Terrain types

`content/terrains/<id>.json`: a kind of battlefield, from which the game generates each one.

- `layout` names the generator (`open`, `street`, `cave`); a new layout is a new generator in the game.
- `size` is the board in metres, `soil` what the ground mostly is (pixel art draws it so), `ground` its colour in 3D, and `mood` the sky, the fog and how dark it is (0 to 100).
- `props` are rules: a prop, how many (`count.min` to `count.max`), and where (`scatter`, `edges`, `rows` along the layout, `clusters`, or `across`: one joined line between the sides, such as a river of lava, with ways through it, begun by the prop's `lineStart`). What each place means is the layout's to decide.

## Where models come from

Each model is made in the editor by Generate, by the Blender scripts in `pipeline/blender/`. A part's or a prop's `source` says from what:

- `shape`: a placeholder shape a script builds.
- `import`: a ready model file (`model`), under a licence the setting allows (`setting-looting-hell.md`): CC0, CC BY with its `author` credited, MIT, or our own. `origin` says where it was found. Nothing non-commercial, share-alike or GNU.
- `ai`: pictures made by tAIverns from a `prompt`, four at a time, framed as one thing on a plain light ground (a prop as a chunky one in few flat colours, since it is drawn a few dozen pixels tall); the one used is kept as `picture`. Its 3D model is made from it by TRELLIS.2 once, kept beside it as `<picture>-mesh.glb`, so the model can be made again at another size without the GPU. A prop's is not committed (about 7 MB each): on another machine it is made again from the picture and the same seed.

The file a model is made from is kept in `pipeline/sources/<collection>/<id>/` and committed with the content; for an AI-made one, its `sources.json` notes the model, its licence, the prompt and the seed. Made from a file, a model keeps only its meshes, is scaled uniformly (a part to its `length`, a prop to its `size.height`) is simplified when it has more triangles than a game piece may, and keeps half its metalness, since the game's scenes have no reflections and full metal (as TRELLIS.2 makes it) shows black in them.

A prop made from a picture is made anew rather than simplified (`crisp.py`), because TRELLIS.2's models are 100,000 triangles with layers inside, and far darker than the picture they were shown: its outside becomes one closed surface of 1,500 triangles, the picture is laid back on it from the side it shows, and what it doesn't show takes the colour of what is most like it. The result is a few flat colours in whole areas, which is what stays readable at the battle's pixel size.
