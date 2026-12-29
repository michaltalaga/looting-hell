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

- **A picture of a model is made ahead** (`npm run bake:pictures`; the camp's cards, the portraits of a battle and the weapons on them alike), never taken in the browser as a card is shown: that needs the 3D engine, the whole model and a second set-up of the graphics card for each. Taking one live is only the way out where none was made.
- **Pixel art's pictures are taken once in each browser**, not made ahead, as each has to fit its place to the pixel. One set-up serves all that a screen asks for, and the browser keeps them for later visits, under names that change with the code that takes them and the models in them. On one's own computer nothing tells when those change, so there they are taken at every visit.
- **A card's pictures are there before it opens** (`presentation/camp/pictures/`). While the player looks about the camp, it lays every card that may be opened out unseen, to learn how large its pictures are, and takes them one by one, in moments when the page has nothing else to do and no more than a third of the time, so that a slow machine isn't held up. What a player opens meanwhile goes first. Pictures still missing then come all at once, never one after another, and nothing moves or glows in their place.
- **The browser keeps every file for good.** A built script, picture or model is served under a name that changes with its content, so the next visit asks for nothing, and new code never meets an old picture. The game's code names models as they lie in `public/`, and only the entry points look up where each is served; a picture lies beside the code that shows it and is imported there, never put in `public/`, where its name would stay the same.
- **An update takes no file away.** A game left open goes on loading the scripts and models of its own version, so each version's files are put in a bucket before it goes live, and the Worker looks there for what the live version lacks. "Not found" is never kept by the browser: while an update spreads, a file may be missing for a second.
- **A page has all its code soon after it opens.** The server on one's own computer keeps no older version, so code fetched later, after a pull, wouldn't fit the page: the camp fetches the battles' code as soon as it has its own.
- **The 3D engine is one file**, shaders included. Left to the build tool, it came as over 500, and nothing was drawn before the last.
- **A 3D view opens on its first whole picture**, and draws nothing until then, as drawing holds up what is loading.
- **How somebody moves is worked out once for as long as the page is open** (`KeptMoves`): every move has to be played through and written down for the graphics card, a tenth of a second or two for each figure, and the camp, the team before the gate, the battle and what follows it show the same people. Threads beside the page do it, what a picture waits for first, so no picture stands still for it.
- **Fighters are made ready bit by bit.** Putting them into a scene is what is left then, and a little of it is done in every frame (`BitByBit`), more of it while nothing is shown before it is done. Everybody of a battle, the enemies not yet seen too, is begun with as it opens, so nobody waits for a fighter who comes on the board.
- **What comes next is made ready while the player looks at something else.** The battle is set up out of sight while the band still walks into Hell, and the moves for the screen after it are asked for once that is done. The camp is put away as they set out, as the pictures of both at once are more than a small graphics card holds.
- **The next page is fetched on the way to it**: the list of games fetches the camp's scripts, and the models of the camp played last.

## The automatic check

CI fails when a change makes a measured page cost more than its baseline (`game/tests/perf/`), or more than this budget where a scenario names a hard limit. Each scenario opens a page in a fixed state, such as a battle with a fixed seed and number of fighters, and measures it in the page itself, so it works with any engine.

CI has no graphics card: it draws on the CPU, so its frame rate says nothing about a player's. And how busy a CI machine is with other work can't be known, so no time measured there is steady enough to fail on: the same commit's 100-fighter battle took 16 to 19 ms a frame on one kind of machine. The check therefore holds a page only to what is the same on every machine: draw calls, triangles, shader programs and bytes loaded, which is also how it checks load time. It still reports two times, with a speed test of the machine beside them: the CPU time the page's main thread uses per frame once nothing is left to load, and how long the page worked at making things ready. One several times its baseline's, scaled by the speed test, is shown as a warning on the run's page and fails nothing: it is then the game that got slower, not the machine. Once the measuring starts, the page's clock moves on 1/60 s from one frame to the next, so a battle plays out the same frames on a slow machine as on a fast one. Frame time, and the graphics card's own time (fill rate, shader cost per pixel, overdraw), are judged on a machine with a graphics card.

A deliberate change of cost updates the baseline: `npm run perf -- --update-snapshots` in `game/`, then commit the changed files in `tests/perf/baselines/` with the before and after numbers in the commit message.
