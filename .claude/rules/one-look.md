# One look: pixel art

Michal, 2026-12-30: "This pixel art will stay. There is no sense in tormenting the 3D view: hide it, and let's not generate any more work in that direction."

So the game, `/trial` and the content editor show everything in pixel art and offer no other look. Ordinary 3D, also called full quality, is hidden, not deleted.

- **Nothing is made for ordinary 3D**: no model, picture, texture, light or shadow setting. Two exceptions: an injury that takes a part of the body off still needs its piece in `pipeline/wardrobe/`, which says where the body ends, and an ordinary prop its `grim-` twin, as it is drawn where all is grimdark (hell's own need none).
- **Nothing is looked at, filmed or tested in it.** Tests ask for what the game draws (`GAME_LOOKS`, `FIGURES_DRAWN`), never for a folder of models by its name.
- **What is wrong only there is left as it is**, and may get worse where keeping it would cost work.
- "3D" elsewhere in these rules and documents means the 3D engine, which draws pixel art too.

To have it back: move its line in `game/src/composition/gameLooks.ts` from `PUT_AWAY_LOOKS` to `GAME_LOOKS`, add `smooth` to `MADE_LOOKS` and to `MADE` in `pipeline/creatures/make.py`, then make every figure, creature and picture anew.
