# One look: pixel art

Michal, 2026-12-30: "This pixel art will stay. There is no sense in tormenting the 3D view: hide it, and let's not generate any more work in that direction."

So the game, `/trial` and the content editor show everything in pixel art (Pixel 2) and offer no other look. Ordinary 3D, also called full quality, is hidden, not deleted: its code and the models it had that day stay where they are.

- **Nothing is made for ordinary 3D**: no model, no picture, no texture, no light or shadow setting. A new thing needs its pixel-art version alone:
  - a piece of clothing, a head or a weapon: its shapes in `pipeline/pixel_wardrobe/` with their line in `pieces.py`, and its choice in the editor's `people.ts`. Only an injury that takes a part of the body off (a hand, a leg) still needs its piece in `pipeline/wardrobe/` too, as that one says where the body ends;
  - a creature: its stance, its module in `pipeline/creatures/pixel/` and its line in `WHOLE_FOR_PIXELS`;
  - a prop of hell: its plain model, no `grim-` twin. An ordinary prop is drawn grim where all is grimdark (`grimInPixels`), so it still needs both.
- **Nothing is looked at, filmed or tested in it.** Tests ask for what the game draws (`GAME_LOOKS`, `DRAWN_FIGURES`, `FIGURES_DRAWN`), never for a folder of 3D models by its name.
- **What is wrong only there is left as it is.** Where a change for pixel art would cost work to keep 3D as it was, let 3D get worse, and don't delete it either.
- "3D" elsewhere in these rules and documents means the 3D engine, which draws pixel art too: the camp, a battle and the editor's views are real models that turn.

To have it back: move its line in `game/src/composition/gameLooks.ts` from `PUT_AWAY_LOOKS` to `GAME_LOOKS`, which brings back the choice in the options, the editor's switch and the tests; add `smooth` to `MADE_LOOKS` and to `MADE` in `pipeline/creatures/make.py`; then make every figure (`pipeline/dressed/make.py`), creature and picture (`npm run bake:pictures`) anew.
