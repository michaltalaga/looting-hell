import { defineConfig } from "vitest/config";

/**
 * How long a unit test, or what runs before it, may take: only one that hangs should run out of it. Vitest's own 5 s and 10 s are
 * too close: a test of 2 s in a cloud session took over 5 on a busy CI machine. Waiting longer costs a passing test nothing.
 * The longest waits are for a whole camp with everybody in it: 21 s on most CI machines, over 30 on a slow one.
 */
const TIMEOUT_MS = 180_000;
/** How long a test polls for something (`expect.poll`), so shorter than the test, which then says what never came. Not `vi.waitFor`: its 1 s can't be set for all tests at once. */
const POLL_TIMEOUT_MS = 90_000;
/** How long a test waits before it looks again: next to nothing, as each look has the view a test polls do a little more of its work. */
const POLL_INTERVAL_MS = 1;

export default defineConfig({
  test: {
    testTimeout: TIMEOUT_MS,
    hookTimeout: TIMEOUT_MS,
    expect: { poll: { timeout: POLL_TIMEOUT_MS, interval: POLL_INTERVAL_MS } },
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["tests/unit/support/steadyClock.ts", "tests/unit/support/pageSizes.ts", "tests/unit/support/stillPage.ts"],
    environment: "node",
    coverage: {
      // Notes what ran for less than V8's does here (2026-12-29): two slow files took 23 s with neither, 36 s with it, 49 s with V8's.
      provider: "istanbul",
      include: ["src/**/*.ts", "admin/**/*.ts", "balance/**/*.ts", "tools/**/*.ts"],
      // The entry points only wire real objects together; the end-to-end tests, and for the simulator tests/infra, cover them.
      exclude: ["src/main.ts", "src/title.ts", "src/games.ts", "src/tacticsOverlay.ts", "src/trial.ts", "src/siteMoves.ts", "src/recordingThread.ts", "admin/main.ts", "admin/galleryMain.ts", "admin/balanceMain.ts", "admin/balanceWorker.ts", "admin/vite.config.ts", "admin/game.vite.config.ts", "admin/editorServer.ts", "balance/run.ts", "balance/program.ts", "balance/crew/threads.ts", "tools/textures/bake.ts", "tools/campPictures/bake.ts", "tools/campPictures/studio.ts", "tools/missionPictures/bake.ts", "tools/hellMap/bake.ts", "tools/figures/outfits.ts", "tools/sounds/make.ts", "tools/oneFile/startOneFile.ts", "tools/battles/run.ts", "tools/battles/program.ts"],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
