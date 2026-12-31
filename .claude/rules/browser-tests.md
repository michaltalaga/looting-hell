# Browser tests that pass on any machine

CI's machines differ twofold in speed, and none is as quick or as slow as the one a test is written on. So a test never looks too early, nor for something already over (Michal, 2026-12-26: "Gonna fix it this time maybe?", after three failures of one branch).

- **Wait for the state, not for a moment.** Look with what asks again until it holds (`toHaveText`, `expect.poll`), and before reading something once wait for what shows that it is there. Before pointing at anything seen in 3D wait until it stays put (`atRest`).
- **An answer from the server says only that some request was answered**, not that yours was, as the game saves one change at a time: look at what the player sees instead.
- **What may be gone by then is asked for without waiting** (`allTextContents`, `count`): `textContent` waits up to two minutes for it to come back.
- **What is shown for a few seconds only** is noted by the page itself as it comes, as a slow machine's looks miss it.
- **Never guess where there is room for somebody**, or where they stand: a band gets to a fight in real time, so it is another place in each run. Ask the board (`tests/e2e/whereToWalk.ts`), and have the view go to whoever is to be clicked first.
- **Skip what a test isn't about** by a key, such as the walk into Hell. What one fighter does is tried one against one (`/trial?fighters=1&first=arquebusier`).
- **In pixel art whatever shines swells and fades**, so look for a steady picture beside it.
- **Try a new or changed test on both kinds of machine** before it goes in: `E2E_PACE=slow` and, where it shows a camp or a battle, `E2E_PACE=quick`. `tests/e2e/pace.ts`.
