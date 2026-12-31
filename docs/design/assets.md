# Assets: fighters, props and terrain types

What the content editor writes and the game reads to draw fighters and generate battlefields. The editor's collections (`game/admin/lootingHell/`) are the full field lists; this note gives only what the code can't.

## Units and axes

- Lengths are metres. A fighter is about 1.75 m tall.
- Models are glTF binaries, +Y up, the front facing +Z, as Babylon loads them.
- A model's name is its record's id; each folder's `made.json` says what each was made from.

## Dressed figures

A figure put together from the wardrobe, asked for by Michal on 23 December 2026 in place of making each of Mad Meg's band whole. A fighter type's is kept in the fighter type itself, since Michal wants a fighter composed in its warband from a bare model (24 December 2026); those ready for foes and the trial battle are files of their own (`content/figures/`) until he decides where foes are composed. One bare woman, one bare man and one bare skeleton (a skeleton is dressed as people are, and the nailed one is a dressed one), everything else on them a piece of its own, in a grim style (Trench Crusade, Diablo). Since 30 December 2026 only pixel art is shown and made (`.claude/rules/one-look.md`).

- Dressing knows no human shape (Michal, 24 December 2026: whatever may be dressed one day, a dog in a vest too, goes through the one mechanism). A body says itself what it is, what it wears and holds, and its moves; nothing else asks which body it is. A creature that nothing is put on stays a creature (`pipeline/creatures/`): a fighter may be one.
- Moves are made for another body, slimmer and wearing nothing, so the game measures each figure as it is dressed and lifts it off the ground, and moves its elbows and hands out of thick clothes, instead of making moves for every build and garment. A new garment, body or move needs no numbers of its own; `bodiesLieOnTheGround.test.ts` and `armsStayOutside.test.ts` check every fighter.
- Head and body are cut from one neck, so any head fits any body with no seam. A scar is cut into the skin, so each head that may bear one has a second model with it.
- A fighter type's figure keeps nothing about its hands (Michal, 26 December 2026): it holds the weapons the fighter type has, in their order, the right hand first, and wears its armour, so rules and picture can't drift apart. Each weapon says as which thing it is held ("Looks like"); gear says which piece of clothing it is, if any shows. Villagers and foes' figures name what they hold.
- How a figure moves follows from what it holds: each part held says how it is used, and each of those has its own moves, since the animation library has none for two hands or long weapons. A blow lands where the weapon is furthest forward, because that is how the game finds when it lands.
- A lasting injury is seen on a fighter for good (Michal, 25 December 2026). Each is a piece of the wardrobe that the injury puts on, never one to choose. A new one in the rules is a piece in both wardrobes, a line in the editor's `people.ts` and one in the game's `INJURY_MARKS`; without them it just isn't seen. Creatures show none.
- Nobody stands in step with the others (Michal, 25 December 2026: everybody breathed at the same moment). `standingJoins.test.ts` checks that every idle move may follow any other. One more such thing to do is a move of the pipeline (`pipeline/handling/standing.py`) and its name in the game's `standing.ts`.
- For the game, `pipeline/dressed/` makes of each figure one model sculpted from a few large shapes, so that it reads at sixty pixels and holds up from near (`pixel-fighters.md`); run it again after a piece or a figure changes.

## Props

`content/props/<id>.json`: a thing that stands on a battlefield.

- `size` is what the rules use, never measured from the model. `footing` is the ground it stands on where that is less than its size, such as a tree's trunk; `propsStandOnTheirHexes.test.ts` fails without one where it is needed.
- `hasFront` marks what is made to be looked at from the front: placed freely, it faces the board's near side and is never turned another way.
- A thing that glows without `fires` only shines, as a pool of lava does.
- `liquids`: the model leaves them out, or holds only a still surface under them, as the game draws them itself, the same way everywhere. A river never begins on open ground (Michal, 25 December 2026): it pours out of a spring, or runs in from beyond the board.
- `house` marks one that fighters go into. Its `top` and the leaf of its `door` are drawn apart, as they move. The three are fitted to hexes, so `propsStandOnTheirHexes.test.ts` checks every such house.
- Most things were made a second time in the dressed figures' grim style: `grim-<id>` beside `<id>`; both stay in the files, as Michal wants the plain ones kept (23 December 2026).
- The game draws the plain ones, as a model full of detail turns to mud in pixel art. The ordinary things (cottages, fences, trees) are too bright for Hell, so where all is grim it takes the grim ones of those (`grimInPixels`). Hell's own grim ones were for ordinary 3D, so a new prop of hell needs none (`.claude/rules/one-look.md`).
- Hell's props are meant for figures too (Michal, 22 December 2026: people may be cooked, caged and impaled there): the cage a fighter fits in, the cauldron, the stakes, the wheel and the rack are empty, and as large as a fighter needs.

## Loot

`content/loot.json`: what fetches gold. A thing that can be carried out of a battle names the prop it is, so one model is seen everywhere. How it lies in two arms comes from its own shape, so a new thing needs a prop and a line there, no numbers.

## Where models come from

Each model is made in the editor by Generate, by the Blender scripts in `pipeline/blender/`. A part's or a prop's `source` says from what:

- `shape`: a placeholder shape a script builds.
- `import`: a ready model file under a licence the setting allows (`setting-looting-hell.md`): CC0, CC BY with its `author` credited, MIT, or our own. Nothing non-commercial, share-alike or GNU.
- `ai`: pictures made by tAIverns from a `prompt`, framed as one thing on a plain light ground (a prop as a chunky one in few flat colours, since it is drawn a few dozen pixels tall). Its 3D model is made from the picture by TRELLIS.2 once, so it can be made again at another size without the GPU. A prop's is not committed (about 7 MB each).

The file a model is made from is kept in `pipeline/sources/<collection>/<id>/` and committed with the content; for an AI-made one, its `sources.json` notes the model, its licence, the prompt and the seed. Made from a file, a model keeps half its metalness, since the game's scenes have no reflections and full metal (as TRELLIS.2 makes it) shows black in them.

A prop made from a picture is made anew rather than simplified (`crisp.py`), because TRELLIS.2's models are 100,000 triangles with layers inside and far darker than the picture they were shown. The result is a few flat colours in whole areas, which is what stays readable at the battle's pixel size.
