import { availableParallelism } from "node:os";
import { defineConfig, devices } from "@playwright/test";
import type { PageOptions } from "./tests/e2e/fixtures.ts";
import { FRAMES_PER_SECOND } from "./tests/e2e/frameCap.ts";
import { ADMIN_CONCEPT_ART, ADMIN_CONTENT_ROOT, ADMIN_DRAFTS_ROOT, ADMIN_GRID_STEPS_ROOT, ADMIN_GRID_VERSIONS_ROOT, ADMIN_PIXEL_DRAFTS_ROOT, ADMIN_PORT, ADMIN_SOURCES_ROOT, ADMIN_URL, FAKE_AI, FAKE_BLENDER } from "./tests/e2e/admin/adminContent.ts";
import { SERVER_STATE } from "./tests/e2e/serverState.ts";

/** Where `wrangler dev` serves the app for the tests. */
const PORT = 8788;
const BASE_URL = `http://127.0.0.1:${PORT}`;
/** How long the server may take to start, including the app's build. */
const SERVER_START_TIMEOUT_MS = 120_000;
/** Pixels a screenshot may differ by: absorbs anti-aliasing between browser builds, never a moved or changed element. */
const MAX_DIFF_PIXELS = 100;
/** How long one performance scenario may take: loading, warming up and timing frames drawn on the CPU. */
const PERF_TEST_TIMEOUT_MS = 300_000;
const ON_CI = Boolean(process.env["CI"]);
/** Where the stand-in sign-in provider runs (tests/e2e/fakeSignInProvider.ts). */
const SIGN_IN_PROVIDER_PORT = 8789;
const SIGN_IN_PROVIDER_URL = `http://127.0.0.1:${SIGN_IN_PROVIDER_PORT}`;
/** Signs the test runs' sessions. The deployed Worker has a secret of its own (.claude/rules/social-login.md). */
const TEST_SIGN_IN_SECRET = "browser-tests-only-not-the-deployed-secret";
/** Settings `wrangler dev` gives the Worker in the tests: the test provider's server, and the test secret. */
const TEST_SETTINGS = { TEST_SIGN_IN_URL: SIGN_IN_PROVIDER_URL, BETTER_AUTH_SECRET: TEST_SIGN_IN_SECRET };
const WRANGLER_VARS = Object.entries(TEST_SETTINGS).map(([name, value]) => `--var ${name}:${value}`).join(" ");
/** How many cores one of CI's machines has. */
const CORES_IN_CI = 4;
const CORES = availableParallelism();
/** How many tests run at once: one for each core of a machine like CI's, and half as many as a larger one has, so that whoever sits at it can go on working. */
const AT_ONCE = Math.max(Math.min(CORES, CORES_IN_CI), Math.floor(CORES / 2));
/**
 * Specs that draw 3D scenes on the CPU: a battle, what comes before and after it, the camp, the editor's battlefields. They load the machine
 * more than others do, so they run after those, and fewer at a time.
 */
const HEAVY_3D_SPECS = ["**/tactics.spec.ts", "**/trial.spec.ts", "**/freeMovement.spec.ts", "**/traits.spec.ts", "**/openingFight.spec.ts", "**/camp3d.spec.ts", "**/afterBattle3d.spec.ts", "**/muster3d.spec.ts", "**/admin/battlefield.spec.ts", "**/admin/fromTheGame.spec.ts"];
/**
 * How many of them run at once. One alone leaves much of a machine like CI's idle, as a page waits for its last frame before
 * it draws the next. But beside two others each took 2.2 times as long there, and ran out of time on a slow machine
 * (2026-12-29); a cloud session, where it was a tenth to a quarter longer, tells nothing of that.
 *
 * CI shares them out among its machines by `PWTEST_SHARD_WEIGHTS` in `package.json`: how many tests each takes, in the order
 * they are listed in, so that all have about as long to do. Even numbers gave one machine twice the work of another.
 */
const HEAVY_3D_AT_ONCE = 2;
/**
 * How many dots a side 3D views draw to a pixel of the page in every spec. Drawing is what those with one spend most of their time on: with half
 * the dots five missions took 3.1 minutes in place of 4.9 (2026-12-29), and six tests of the editor 1.1 in place of 3.4 (2026-12-31), which had kept
 * slow machines so busy that tests with no 3D in them ran out of time beside them. A test that looks at finer parts asks for all of them.
 */
const DOTS_A_PIXEL = 0.5;
/** How long those specs wait for what a frame draws, such as a tag over a fighter's head: one frame drawn on the CPU can take longer than what the others wait. */
const HEAVY_3D_EXPECT_TIMEOUT_MS = 30_000;
/** How long a click there waits for what it is to click: one that can never come then says so, in place of using up all of the test's five minutes and saying nothing. */
const HEAVY_3D_ACTION_TIMEOUT_MS = 120_000;
/**
 * How often one of those specs' tests is tried again on CI once it failed: how long a frame drawn on the CPU takes varies
 * twofold between CI's machines, and a page too slow once is seldom so twice. A test that needed it is a warning on the run.
 */
const HEAVY_3D_RETRIES = ON_CI ? 1 : 0;
/** Their screenshots are named for the browser, as the other projects' are, not for the project. */
const SAME_BROWSER_SNAPSHOTS = "{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}-chromium{-snapshotSuffix}{ext}";
/**
 * How long a test may take and how long it waits for one thing. Playwright's own 30 s and 5 s are too close: CI's machines
 * differ by half in speed, tests of 17 s took 26 on a slow one, and one that stood still for some seconds failed a test
 * whose screen was right. The longest take 50 to 55 s there, and one of them ran out of 90 on a machine 1.6 times slower than
 * usual, with nothing wrong (2026-12-31). Waiting longer costs a passing test nothing.
 */
const TEST_TIMEOUT_MS = 150_000;
const EXPECT_TIMEOUT_MS = 20_000;
/** What every project expects of a page: how long it waits for it, and how it compares screenshots. */
const EXPECT = { timeout: EXPECT_TIMEOUT_MS, toHaveScreenshot: { maxDiffPixels: MAX_DIFF_PIXELS } };
/** No test ever reaches the service that records players, whose data is real: what a page sends as it is left gets past the stand-in (tests/e2e/fakePostHog.ts). */
const NO_RECORDING = "--host-resolver-rules=MAP *.posthog.com ~NOTFOUND";
/** Browser options every project shares. */
const CHROMIUM = {
  ...devices["Desktop Chrome"],
  viewport: { width: 1280, height: 800 },
  framesPerSecond: FRAMES_PER_SECOND,
  // A Chromium of the machine's own, where Playwright's isn't installed (a Claude cloud session), and
  // WebGL drawn on the CPU, as CI and a cloud session have no graphics card, for the 3D views. Letters
  // unhinted, so words are as wide on every machine: CI's hint, and round each letter to whole pixels. And silent, even
  // where the tests run in a window: the game itself plays nothing to a browser a program drives (`composeSound`).
  launchOptions: { executablePath: process.env["CHROMIUM_PATH"] || undefined, args: ["--font-render-hinting=none", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", NO_RECORDING] },
};

export default defineConfig<PageOptions>({
  fullyParallel: true,
  workers: AT_ONCE,
  reporter: [["list"], ["./tests/e2e/retriedTests.ts"]],
  // Outside CI, a missing screenshot baseline is written (look at it before committing it). CI never
  // writes one, so a baseline that wasn't committed fails CI.
  updateSnapshots: ON_CI ? "none" : "missing",
  timeout: TEST_TIMEOUT_MS,
  expect: EXPECT,
  use: {
    baseURL: BASE_URL,
    trace: "off",
  },
  projects: [
    { name: "chromium", testDir: "tests/e2e", testIgnore: HEAVY_3D_SPECS, use: { ...CHROMIUM, dotsAPixel: DOTS_A_PIXEL } },
    { name: "chromium-3d", testDir: "tests/e2e", testMatch: HEAVY_3D_SPECS, expect: { ...EXPECT, timeout: HEAVY_3D_EXPECT_TIMEOUT_MS }, use: { ...CHROMIUM, dotsAPixel: DOTS_A_PIXEL, actionTimeout: HEAVY_3D_ACTION_TIMEOUT_MS }, dependencies: ["chromium"], workers: HEAVY_3D_AT_ONCE, retries: HEAVY_3D_RETRIES, snapshotPathTemplate: SAME_BROWSER_SNAPSHOTS },
    // The performance check (docs/engineering/performance.md): after every other test and one page at a
    // time, so nothing else runs on the machine while it times frames.
    { name: "perf", testDir: "tests/perf", use: CHROMIUM, dependencies: ["chromium", "chromium-3d"], workers: 1, timeout: PERF_TEST_TIMEOUT_MS },
  ],
  webServer: [
    // The stand-in sign-in provider that the Worker's test provider signs in with.
    {
      command: `node tests/e2e/fakeSignInProvider.ts ${SIGN_IN_PROVIDER_PORT}`,
      url: SIGN_IN_PROVIDER_URL,
      reuseExistingServer: !ON_CI,
    },
    // The app as Cloudflare runs it: built, then its Worker and its assets served locally by wrangler. The Worker sees
    // the local address, not the app's domain, so sign-in comes back here and the test provider is offered.
    {
      command: `node tests/e2e/resetServerState.ts && npm run build && npx wrangler dev --ip 127.0.0.1 --port ${PORT} --infer-origin-from-routes=false --persist-to ${SERVER_STATE} ${WRANGLER_VARS}`,
      url: BASE_URL,
      reuseExistingServer: !ON_CI,
      timeout: SERVER_START_TIMEOUT_MS,
    },
    // The content editor, as `npm run admin` runs it, on a copy of the content, with Blender's and tAIverns' stand-ins and a few pictures of concept art.
    {
      command: `node tests/e2e/admin/resetContent.ts && npx vite --config admin/vite.config.ts --host 127.0.0.1 --port ${ADMIN_PORT} --strictPort`,
      url: ADMIN_URL,
      env: { ADMIN_CONTENT_ROOT, ADMIN_SOURCES_ROOT, ADMIN_DRAFTS_ROOT, ADMIN_GRID_STEPS_ROOT, ADMIN_GRID_VERSIONS_ROOT, ADMIN_PIXEL_DRAFTS_ROOT, ADMIN_BLENDER_COMMAND: FAKE_BLENDER, ADMIN_AI_COMMAND: FAKE_AI, ADMIN_CONCEPT_ART },
      reuseExistingServer: !ON_CI,
      timeout: SERVER_START_TIMEOUT_MS,
    },
  ],
});
