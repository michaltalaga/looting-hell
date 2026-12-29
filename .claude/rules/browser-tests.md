# Browser tests that pass on any machine

CI's machines differ twofold in speed, and none is as quick or as slow as the one a test is written on. So a test never looks too early, nor for something already over (Michal, 2026-12-26: "Gonna fix it this time maybe?", after three failures of one branch).

- **Wait for the state, not for a moment.** Look with what asks again until it holds (`toHaveText`, `toHaveCount`, `expect.poll`), and before reading something once (a style, a size, a text to compare with later) wait for what shows that it is there.
- **An answer from the server says only that some request was answered**, not that yours was. The game saves one change at a time, so the save you hear may be the one before: look at what the player sees instead. A page may be left right after a change, as the game sends what waits as it is left.
- **What is shown for a few seconds only** is noted by the page itself as it comes (`noteFaintestLevel`; `attackByClick` for the line that tells of a blow, until an enemy strikes three seconds later), as a slow machine's looks miss it.
- **Never guess where there is room for somebody.** A band gets to where it is noticed in real time, so who stands where in a fight is another in each run, and the view moves to whoever is chosen near its edge. `whereToWalk` and `whereBothWalk` (`tests/e2e/whereToWalk.ts`) ask the board for a spot where a click sends somebody (2026-12-28, after a dozen guessed spots all missed in CI, twice in a row).
- **Try a new or changed test on both kinds of machine** before it goes in: `E2E_PACE=slow` (late answers, slow code) and, where it shows 3D, `E2E_PACE=quick` (hardly any drawing, so everything is over sooner). `tests/e2e/pace.ts`.
