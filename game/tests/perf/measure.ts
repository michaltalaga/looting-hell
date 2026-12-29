import type { CDPSession, Page } from "@playwright/test";
import { bytesOf, loadedByThreads } from "./loadedFiles.ts";
import { summarize, type Measurement } from "./measurement.ts";
import { installFrameProbe } from "./probe/frameProbe.ts";
import { askedFiles, speedTest } from "./probe/pageCosts.ts";
import type { PerfScenario } from "./scenario.ts";
import type { ShaderDefines } from "./shaders.ts";

/** Frames left to run after the page is ready, before measuring: the first ones may still compile shaders and fill caches. */
const WARM_UP_FRAMES = 5;
/** Frames measured. Drawn on the CPU, as in CI, a big battle's frame takes seconds. */
const MEASURED_FRAMES = 20;
/** The Chrome DevTools metric of the CPU time the page's main thread has used, in seconds. */
const MAIN_THREAD_TIME = "ThreadTime";
const MS_PER_SECOND = 1000;

/** Waits in the page, not by asking it again and again, which would add work to the frames being measured. */
async function waitForFrames(page: Page, count: number): Promise<void> {
  await page.evaluate((least) => window.frameProbe?.whenFrames(least), count);
}

/** CPU time the page's main thread has used so far, in ms. */
async function mainThreadTime(devTools: CDPSession): Promise<number> {
  const { metrics } = await devTools.send("Performance.getMetrics");
  const seconds = metrics.find((metric) => metric.name === MAIN_THREAD_TIME)?.value;
  if (seconds === undefined) throw new Error(`The browser reports no ${MAIN_THREAD_TIME}`);
  return seconds * MS_PER_SECOND;
}

/** Bytes of all the page has loaded, and the threads beside it, since the scenario last forgot what was loaded on the way. */
async function bytesLoaded(page: Page): Promise<number> {
  const since = await page.evaluate(() => window.frameProbe?.loadingSince() ?? 0);
  const ofThreads = await Promise.all(page.workers().map((thread) => thread.evaluate(askedFiles)));
  return bytesOf([...(await page.evaluate(askedFiles)), ...loadedByThreads(ofThreads.flat(), since)]);
}

/** What a page costs, and the shaders it made, which tell why when they are too many. */
export interface Measured {
  readonly costs: Measurement;
  readonly shaders: readonly ShaderDefines[];
}

/** Opens the scenario's page with the probe in it and measures what a typical frame, and loading, costs. */
export async function measure(page: Page, scenario: PerfScenario): Promise<Measured> {
  // On a blank page, while the scenario's drawing (on the CPU, in CI) doesn't keep the machine busy: before it
  // starts, and after it has stopped, in case something else, such as the last test's page closing, was still running.
  const speedTestBefore = await page.evaluate(speedTest);
  const devTools = await page.context().newCDPSession(page);
  await devTools.send("Performance.enable");
  await page.addInitScript(installFrameProbe);
  await scenario.open(page);
  // The frames drawn while the page loaded are no warming up of what it shows now. On the way there it drew no more than the machine keeps up with.
  await page.evaluate(() => {
    window.liftFrameCap?.();
    window.frameProbe?.steadyClock();
    window.frameProbe?.restart();
  });
  await waitForFrames(page, WARM_UP_FRAMES);
  // Counted now: shaders compiled later, as a fight goes on, depend on how far it got.
  const { shaders, makingReadyMs } = await page.evaluate(() => ({ shaders: window.frameProbe?.shaderPrograms() ?? [], makingReadyMs: window.frameProbe?.makingReadyMs() ?? 0 }));
  await page.evaluate(() => window.frameProbe?.restart());
  const threadBefore = await mainThreadTime(devTools);
  await waitForFrames(page, MEASURED_FRAMES);
  const mainThreadMs = (await mainThreadTime(devTools)) - threadBefore;
  const frames = await page.evaluate(() => window.frameProbe?.frames().slice(0) ?? []);
  const loaded = await bytesLoaded(page);
  await page.goto("about:blank");
  const speedTestMs = Math.min(speedTestBefore, await page.evaluate(speedTest));
  return { costs: summarize({ frames, mainThreadMs, makingReadyMs, shaderPrograms: shaders.length, bytesLoaded: loaded, speedTestMs }), shaders };
}
