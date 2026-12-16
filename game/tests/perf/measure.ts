import type { Page } from "@playwright/test";
import { summarize, type Measurement } from "./measurement.ts";
import { installFrameProbe } from "./probe/frameProbe.ts";
import { bytesLoaded, speedTest } from "./probe/pageCosts.ts";
import type { PerfScenario } from "./scenario.ts";

/** Frames left to run after the page is ready, before measuring: the first ones may still compile shaders and fill caches. */
const WARM_UP_FRAMES = 10;
/** Frames whose median makes the typical frame. Drawn on the CPU, a big battle's frame takes most of a second. */
const MEASURED_FRAMES = 40;
/** How often to look whether enough frames have run: a timer, as polling on frames would add work to them. */
const POLL_MS = 100;
/** How long the frames may take: drawn on the CPU, as in CI, one frame can take a good part of a second. */
const FRAMES_TIMEOUT_MS = 120_000;

async function waitForFrames(page: Page, count: number): Promise<void> {
  await page.waitForFunction((least) => (window.frameProbe?.frames().length ?? 0) >= least, count, { polling: POLL_MS, timeout: FRAMES_TIMEOUT_MS });
}

/** Opens the scenario's page with the probe in it and measures what a typical frame, and loading, costs. */
export async function measure(page: Page, scenario: PerfScenario): Promise<Measurement> {
  // On a blank page, while the scenario's drawing (on the CPU, in CI) doesn't keep the machine busy: before it
  // starts, and after it has stopped, in case something else, such as the last test's page closing, was still running.
  const speedTestBefore = await page.evaluate(speedTest);
  await page.addInitScript(installFrameProbe);
  await scenario.open(page);
  // Counted once the page is ready: shaders compiled later, as a fight goes on, depend on how far it got.
  const shaderPrograms = await page.evaluate(() => window.frameProbe?.shaderPrograms() ?? 0);
  await waitForFrames(page, WARM_UP_FRAMES);
  await page.evaluate(() => window.frameProbe?.restart());
  await waitForFrames(page, MEASURED_FRAMES);
  const frames = await page.evaluate(() => window.frameProbe?.frames().slice(0) ?? []);
  const loaded = await page.evaluate(bytesLoaded);
  await page.goto("about:blank");
  const speedTestMs = Math.min(speedTestBefore, await page.evaluate(speedTest));
  return summarize({ frames, shaderPrograms, bytesLoaded: loaded, speedTestMs });
}
