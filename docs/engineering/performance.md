# Performance budget

Design for headroom, not just for "it runs". At 60 frames per second a frame has about 16 ms. Every system gets a budget, and it must handle several times its expected load within that budget on a mid-range laptop.

- **Fighters:** a typical battle (about 20 fighters) costs at most 2–3 ms of CPU per frame for all of them together. 100 fighters must still fit in a 60 FPS frame.
- **Repeated things** (fighters, bases, rubble, props, particles) are drawn in batches, with instancing, not one draw call each.
- **Unchanging things** (the city, its shadows, baked lighting) are computed once, not every frame.
- **Character animation** runs on the graphics card by default. Per-bone animation on the CPU is reserved for the rare case that needs it.
- **Cost** scales with what is visible, not with what exists.

These techniques belong to the presentation provider, so game code never deals with them. Measure every performance-related change before and after, by CPU and frame time per frame, and record the numbers in the commit message.

## The automatic check

CI fails when a change makes a measured page cost more than its baseline (`game/tests/perf/`), or more than this budget where a scenario names a hard limit. Each scenario opens a page in a fixed state, such as a battle with a fixed seed and number of fighters, and measures it in the page itself, so it works with any engine.

CI has no graphics card: it draws on the CPU, so its frame rate says nothing about a player's. The check therefore holds a page to what is the same on every machine (draw calls, triangles, shader programs, bytes loaded) and to the CPU time the page's main thread uses per frame, which leaves out the time it waits for that drawing. The page's clock moves on 1/60 s from one frame to the next, so a battle plays out the same frames on a slow machine as on a fast one. That time is compared with its baseline after scaling by a fixed speed test run on the same machine; the scaling is rough (CI's frames took 0.75 to 1.4 times a cloud session's), so only twice the baseline fails. A time limit from this budget holds on a typical CI machine and is scaled by the same speed test, which tracks CI's machines well (a slower one ran both the test and the frames about a fifth slower). Load time is checked through its causes, bytes and shaders. What the check can't see is the graphics card's own time (fill rate, shader cost per pixel, overdraw): judge that on a machine with one.

A deliberate change of cost updates the baseline: `npm run perf -- --update-snapshots` in `game/`, then commit the changed files in `tests/perf/baselines/` with the before and after numbers in the commit message.
