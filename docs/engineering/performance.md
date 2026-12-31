# Performance budget

Design for headroom, not just for "it runs". At 60 frames per second a frame has about 16 ms. Every system gets a budget, and it must handle several times its expected load within that budget on a mid-range laptop.

- **Fighters:** a typical battle (about 20) costs at most 2 to 3 ms of CPU a frame for all of them together, and 100 must still fit in a frame. So their moves are baked into textures and run on the graphics card: with a skeleton each, 25 fighters filled a frame, and baked 400 took 2.4 ms of CPU (measured on an RTX 4060 Ti).
- **Repeated things** are drawn in batches, not one draw call each.
- **Unchanging things** are computed once, not every frame.
- **Cost scales with what is visible**, not with what exists, and detail follows size on screen.

These techniques belong to the presentation, so game code never deals with them. Measure every performance-related change before and after, and record the numbers in the commit message.

## Loading

A screen opens whole and at once (Michal, 24 December 2026, who saw buildings and fighters filling in one by one), best with no sign of loading at all (28 December). What would come in piece by piece is made ready before, or kept out of sight until all of it is there.

- **The browser keeps every file for good**, so each is served under a name that changes with its content, and nothing else may be kept: his browser once laid new letters over old ones.
- **An update takes no file away**, as a game left open goes on loading those of its own version, and "not found" is never kept, as a file may be missing for a second while an update spreads.
- **How somebody moves is worked out once** for as long as the page is open, beside the page, as every scene shows the same people. Most waits between screens were that, done anew.
- **What comes next is made ready while the player looks at something else**, but two scenes at once are more than a small graphics card holds.

## The automatic check

CI fails when a change makes a measured page cost more than its baseline (`game/tests/perf/`) or than this budget. How busy a CI machine is can't be known, and it has no graphics card, so a time never fails (Michal, 16 December): pages are held to what is the same on every machine, draw calls, triangles, shaders and bytes, and speed is judged on a machine with a graphics card.

A deliberate change of cost updates the baseline: `npm run perf -- --update-snapshots` in `game/`, then commit `tests/perf/baselines/` with the before and after numbers in the commit message.
