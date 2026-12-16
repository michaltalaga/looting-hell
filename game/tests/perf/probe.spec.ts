import { expect, test } from "../e2e/fixtures.ts";
import { samplePage, SAMPLE } from "./fixture/samplePage.ts";
import { measure } from "./measure.ts";

test("the probe counts what a page draws in a frame, the time its frames take and what it loads", async ({ page }) => {
  const measured = await measure(page, samplePage);

  expect(measured.drawCalls).toBe(2);
  expect(measured.triangles).toBe(SAMPLE.plainTriangles + SAMPLE.instances * SAMPLE.trianglesPerInstance);
  expect(measured.shaderPrograms).toBe(1);
  expect(measured.frameCpuMs).toBeGreaterThanOrEqual(SAMPLE.busyMs);
  expect(measured.bytesLoaded).toBeGreaterThan(SAMPLE.payloadBytes);
  expect(measured.speedTestMs).toBeGreaterThan(0);
});
