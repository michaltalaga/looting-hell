import { expect, test } from "../e2e/fixtures.ts";
import { samplePage, SAMPLE } from "./fixture/samplePage.ts";
import { measure } from "./measure.ts";
import { median } from "./measurement.ts";
import { installFrameProbe } from "./probe/frameProbe.ts";

/** Frames to watch the sample page's clock over. */
const CLOCK_FRAMES = 20;

test("the probe counts what a page draws in a frame, the time its frames take and what it loads", async ({ page }) => {
  const { costs: measured, shaders } = await measure(page, samplePage);

  expect(measured.drawCalls).toBe(2);
  expect(measured.triangles).toBe(SAMPLE.plainTriangles + SAMPLE.instances * SAMPLE.trianglesPerInstance);
  expect(measured.shaderPrograms).toBe(1);
  expect(shaders).toEqual([[SAMPLE.shaderDefine]]);
  expect(measured.frameCpuMs).toBeGreaterThanOrEqual(SAMPLE.busyMs);
  expect(measured.makingReadyMs).toBeCloseTo(SAMPLE.makingReadyMs);
  expect(measured.bytesLoaded).toBeGreaterThan(SAMPLE.payloadBytes + SAMPLE.threadPayloadBytes);
  expect(measured.speedTestMs).toBeGreaterThan(0);
});

test("a scenario can leave out what was loaded on the way to its own screen", async ({ page }) => {
  const { costs: measured } = await measure(page, {
    ...samplePage,
    async open(opened) {
      await samplePage.open(opened);
      await opened.evaluate(() => {
        window.frameProbe?.forgetLoading();
        // The canvas left behind links another program.
        const gl = document.querySelector("canvas")?.getContext("webgl2");
        gl?.linkProgram(gl.createProgram());
      });
    },
  });
  expect(measured.shaderPrograms).toBe(0);
  expect(measured.makingReadyMs).toBe(0);
  expect(measured.bytesLoaded).toBeLessThan(SAMPLE.payloadBytes);
  expect(measured.drawCalls).toBe(2);
});

test("the page's clock moves on 1/60 s from one frame to the next once it is steadied", async ({ page }) => {
  await page.addInitScript(installFrameProbe);
  await samplePage.open(page);
  const clock = await page.evaluate(async (count) => {
    const { sampleClock } = window as unknown as { sampleClock: number[] };
    const from = sampleClock.length;
    window.frameProbe?.steadyClock();
    window.frameProbe?.restart();
    await window.frameProbe?.whenFrames(count);
    return sampleClock.slice(from);
  }, CLOCK_FRAMES);
  const steps = clock.slice(1).map((time, index) => time - (clock[index] ?? 0));
  expect(median(steps)).toBeCloseTo(1000 / 60, 1);
});
