# Performance budget

Design for headroom, not just for "it runs". At 60 frames per second a frame has about 16 ms. Every system gets a budget, and it must handle several times its expected load within that budget on a mid-range laptop.

- **Fighters:** a typical battle (about 20 fighters) costs at most 2–3 ms of CPU per frame for all of them together. 100 fighters must still fit in a 60 FPS frame.
- **Repeated things** (fighters, bases, rubble, props, particles) are drawn in batches, with instancing, not one draw call each.
- **Unchanging things** (the city, its shadows, baked lighting) are computed once, not every frame.
- **Character animation** runs on the graphics card by default. Per-bone animation on the CPU is reserved for the rare case that needs it.
- **Cost** scales with what is visible, not with what exists.
- **Detail** follows size on screen: a fighter shown small is drawn from its body's simple copy, and skin that clothes cover isn't drawn at all.

These techniques belong to the presentation provider, so game code never deals with them. Measure every performance-related change before and after, by CPU and frame time per frame, and record the numbers in the commit message.

## Loading

A screen opens whole and at once. What would come in piece by piece is made ready before, or kept out of sight until all of it is there.

- **Small pictures of models** are made ahead where they can be (`npm run bake:pictures`), as taking one needs the 3D engine and a second set-up of the graphics card. Those on cards in pixel art must fit their place to the pixel, so they are taken once in each browser instead, ahead of the card's opening, and kept.
- **The browser keeps every file for good**, so each is served under a name that changes with its content. A picture therefore lies beside the code that imports it, never in `public/`, where its name would stay the same.
- **An update takes no file away.** A game left open goes on loading the files of its own version, so each version's files are put in a bucket before it goes live. "Not found" is never kept by the browser, as a file may be missing for a second while an update spreads.
- **A page has all its code soon after it opens**, as the server on one's own computer keeps no older version and code fetched after a pull wouldn't fit the page.
- **The 3D engine is one file**: left to the build tool it came as over 500, and nothing was drawn before the last.
- **How somebody moves is worked out once for as long as the page is open** (`KeptMoves`), by threads beside the page, as it costs a tenth of a second or two a figure and the camp, the team, the battle and what follows show the same people.
- **What comes next is made ready while the player looks at something else** (the battle while the band walks into Hell), but the camp is put away as they set out, as both at once are more than a small graphics card holds.

## The automatic check

CI fails when a change makes a measured page cost more than its baseline (`game/tests/perf/`), or more than this budget where a scenario names a hard limit. Each scenario opens a page in a fixed state, such as a battle with a fixed seed and number of fighters, and measures it in the page itself, so it works with any engine.

CI has no graphics card: it draws on the CPU, so its frame rate says nothing about a player's. And how busy a CI machine is with other work can't be known, so no time measured there is steady enough to fail on: the same commit's 100-fighter battle took 16 to 19 ms a frame on one kind of machine. The check therefore holds a page only to what is the same on every machine: draw calls, triangles, shader programs and bytes loaded, which is also how it checks load time. It still reports two times, with a speed test of the machine beside them: the CPU time the page's main thread uses per frame once nothing is left to load, and how long the page worked at making things ready. One several times its baseline's, scaled by the speed test, is shown as a warning on the run's page and fails nothing: it is then the game that got slower, not the machine. Once the measuring starts, the page's clock moves on 1/60 s from one frame to the next, so a battle plays out the same frames on a slow machine as on a fast one. Frame time, and the graphics card's own time (fill rate, shader cost per pixel, overdraw), are judged on a machine with a graphics card.

A deliberate change of cost updates the baseline: `npm run perf -- --update-snapshots` in `game/`, then commit the changed files in `tests/perf/baselines/` with the before and after numbers in the commit message.
