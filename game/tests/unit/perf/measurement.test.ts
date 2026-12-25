import { describe, expect, it } from "vitest";
import { median, summarize } from "../../perf/measurement.ts";

describe("median", () => {
  it("takes the middle of an odd count, whatever the order", () => {
    expect(median([9, 1, 5])).toBe(5);
  });

  it("takes the mean of the two middle values of an even count", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("isn't moved by a few slow frames", () => {
    expect(median([2, 2, 2, 2, 400])).toBe(2);
  });

  it("refuses an empty list", () => {
    expect(() => median([])).toThrow(RangeError);
  });
});

describe("summarize", () => {
  it("reduces the frames to a typical one, shares the CPU time between them and keeps the page's totals", () => {
    const frames = [
      { drawCalls: 10, triangles: 900 },
      { drawCalls: 12, triangles: 1000 },
      { drawCalls: 12, triangles: 1100 },
    ];
    expect(summarize({ frames, mainThreadMs: 30, makingReadyMs: 450, shaderPrograms: 7, bytesLoaded: 1234, speedTestMs: 16 })).toEqual({
      drawCalls: 12,
      triangles: 1000,
      frameCpuMs: 10,
      makingReadyMs: 450,
      shaderPrograms: 7,
      bytesLoaded: 1234,
      speedTestMs: 16,
    });
  });
});
