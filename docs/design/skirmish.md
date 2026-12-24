# Skirmish: the 3D test bed

Status: built 16 December 2026, as a first playable preview. Companion to [battle-extension-points.md](battle-extension-points.md).

The skirmish screen (reached from the camp's top bar) is where fighters and boards are tried in 3D before the real battle exists: pick a board, set fighters of two warbands down as the content editor defines them, and let them fight.

## What is deliberately left open

Michal hasn't decided whether battles run in real time or in turns, nor whether they are fought on hexes, squares or freely. So nothing outside a provider assumes either:

- **How a battle moves on** is a `BattleFlow`: it says which sides may give orders now and what happens as time passes, as an ordered list of steps (walk, strike, land the blows, declare a winner). Real time is the only flow so far; turns or activations would be another flow, not a change to the commands or the screen.
- **The space** is a `BattleSpace` (distance, where a fighter may stand, the way from one place to another). Free movement on a fine grid is the only one so far; a square or hex grid would be another provider. The numbers of a fight are a `BattleRules` provider, placeholders until the rules are settled.
- **Who commands a side** is a `SideController`, asked for its orders the same way every time: the player through the screen, or the computer. A second player across the network is one more controller (as in Underworlds Online 2).

## Boards from terrain types

A terrain type (content, edited in the editor) names a layout, which plans the board's shape and where the sides set up, and for each prop a count and a placement (scatter, rows, edges, clusters). Both are providers registered in the composition root. The board the generator makes carries its own geometric twin (obstacles with their footprint, height and cover), which the rules read; the 3D view only draws it, from the pipeline's models where they exist and simple stand-ins where they don't.

## Drawing

Fighters are drawn as the performance budget asks: every body part and held part is one instanced mesh for all fighters, with only the clips a battle plays baked into a texture per body, so the graphics card animates them.

How scenery looks is a provider (`SurfaceLook`), chosen in the composition root. The game's look textures houses, walls, furniture, roads and the ground like the first 3D test (`prototypes/scene-test`): plaster, stone, wood, roof tiles, cobbles and earth drawn by code and baked once into PNG files (`npm run bake:textures`), kept small because players download them. It swaps the plain materials of the placeholder models by their names and maps each triangle onto its own plane, since those models carry no texture coordinates. Models that come with their own textures (AI-made ones) will keep them.

The air over the board is a provider too (`BoardAtmosphere`). The game's is the first 3D test's night, which Michal asked the battle to look like: a sky with the moon, fire, sparks and smoke on lamps and braziers whose lights flicker, ash falling, mist on the ground, fires far off, and the picture graded like moonlight and firelight with a glow round bright things. How dark and foggy a board is stays its terrain's mood, edited as content. Tests use still air.

Fallen fighters are thrown as ragdolls by the felling blow, away from the nearest foe, and land on the board and against its scenery (boxes on the footprints the rules use). This is the physics module's show-only effects (`BattleEffects`), behind a provider of the stage (`FallShow`) that the composition root picks; without it a fallen fighter plays its death clip. It watches the battle's state rather than its events, as the crowd does, so it needs nothing from the rules.

Wounds spill blood as in the hex battle ([hex-battle.md](hex-battle.md)), from the same events and by the same code.

Bombs, first tried on the physics test page, are part of the battle: the Bomb button arms them and a click on the board drops one there. Who is hurt and who falls is a battle command and a rule (`blast`), like any other change of state; the screen hears the battle's `bombed` event and has the fall show burst there and tear apart the fallen near its middle and throw the rest, as the test page does.

## Dev mode

To try a concept before it becomes content or code, `npm run dev` adds a Dev button (or the ` key) to the skirmish: put any fighter or prop down where the board is clicked, take props away, change a fighter's stats, the light, the camera and the battle's speed, and open Babylon's inspector. It exists only in the development server, never in a build, and changes nothing that is saved. The inspector is downloaded when asked for rather than installed, because its npm package would add hundreds of megabytes to every install.
