import { describe, expect, it } from "vitest";
import { checkAgainstBaseline, checkAgainstBudget, checkBatched, describeChecks, type Metric } from "../../perf/limits.ts";
import type { Measurement } from "../../perf/measurement.ts";

const BASELINE: Measurement = { drawCalls: 40, triangles: 100_000, frameCpuMs: 4, shaderPrograms: 10, bytesLoaded: 5_000_000, speedTestMs: 20 };

const failed = (checks: ReturnType<typeof checkAgainstBaseline>): Metric[] => checks.filter((check) => !check.passed).map((check) => check.metric);

describe("checking against the baseline", () => {
  it("passes a page that costs what its baseline did", () => {
    expect(failed(checkAgainstBaseline(BASELINE, BASELINE))).toEqual([]);
  });

  it("passes a page that costs less", () => {
    const cheaper = { ...BASELINE, drawCalls: 20, triangles: 50_000, frameCpuMs: 1, shaderPrograms: 5, bytesLoaded: 1 };
    expect(failed(checkAgainstBaseline(cheaper, BASELINE))).toEqual([]);
  });

  it("fails each count that rose clearly, and only those", () => {
    const heavier = { ...BASELINE, drawCalls: 60, bytesLoaded: 9_000_000 };
    expect(failed(checkAgainstBaseline(heavier, BASELINE))).toEqual(["drawCalls", "bytesLoaded"]);
  });

  it("lets counts rise a little, as a small change may add a mesh", () => {
    expect(failed(checkAgainstBaseline({ ...BASELINE, drawCalls: 42, triangles: 105_000 }, BASELINE))).toEqual([]);
  });

  it("lets shader programs vary by a few, as the engine may compile a material twice", () => {
    expect(failed(checkAgainstBaseline({ ...BASELINE, shaderPrograms: 13 }, BASELINE))).toEqual([]);
    expect(failed(checkAgainstBaseline({ ...BASELINE, shaderPrograms: 20 }, BASELINE))).toEqual(["shaderPrograms"]);
  });

  it("fails a frame that takes twice as long on the same machine, and not one a little slower", () => {
    expect(failed(checkAgainstBaseline({ ...BASELINE, frameCpuMs: 9 }, BASELINE))).toEqual(["frameCpuMs"]);
    expect(failed(checkAgainstBaseline({ ...BASELINE, frameCpuMs: 6 }, BASELINE))).toEqual([]);
  });

  it("ignores a rise in frame time too small to tell from noise", () => {
    const tiny = { ...BASELINE, frameCpuMs: 0.2 };
    expect(failed(checkAgainstBaseline({ ...tiny, frameCpuMs: 0.6 }, tiny))).toEqual([]);
  });

  it("scales the baseline's frame time to the measuring machine's speed", () => {
    const slowerMachine = { ...BASELINE, speedTestMs: BASELINE.speedTestMs * 2 };
    expect(failed(checkAgainstBaseline({ ...slowerMachine, frameCpuMs: 12 }, BASELINE))).toEqual([]);
    expect(failed(checkAgainstBaseline({ ...slowerMachine, frameCpuMs: 17 }, BASELINE))).toEqual(["frameCpuMs"]);
  });

  it("never holds the page to the speed test itself", () => {
    const checks = checkAgainstBaseline(BASELINE, BASELINE);
    expect(checks.map((check) => check.metric)).not.toContain("speedTestMs");
    expect(checks.every((check) => check.limit === "baseline")).toBe(true);
  });
});

describe("checking against the budget", () => {
  it("checks only the costs the budget names", () => {
    const checks = checkAgainstBudget(BASELINE, { frameCpuMs: 4 });
    expect(checks.map((check) => check.metric)).toEqual(["frameCpuMs"]);
    expect(checks.every((check) => check.passed && check.limit === "budget")).toBe(true);
  });

  it("fails a cost over its hard limit, whatever the baseline allows", () => {
    expect(checkAgainstBudget({ ...BASELINE, speedTestMs: 14.5, frameCpuMs: 17 }, { frameCpuMs: 16.7 })).toMatchObject([{ metric: "frameCpuMs", passed: false }]);
    expect(checkAgainstBudget({ ...BASELINE, drawCalls: 41 }, { drawCalls: 40 })).toMatchObject([{ metric: "drawCalls", passed: false }]);
  });

  it("scales a time limit to the measuring machine's speed, and a count limit not at all", () => {
    const limits = { frameCpuMs: 16.7, drawCalls: 40 };
    const slowerMachine = { ...BASELINE, speedTestMs: 29, frameCpuMs: 30, drawCalls: 41 };
    expect(checkAgainstBudget(slowerMachine, limits).map((check) => check.passed)).toEqual([true, false]);
    const fasterMachine = { ...BASELINE, speedTestMs: 7.25, frameCpuMs: 10, drawCalls: 40 };
    expect(checkAgainstBudget(fasterMachine, limits).map((check) => check.passed)).toEqual([false, true]);
  });
});

describe("describing the checks", () => {
  it("gives one line per check", () => {
    const checks = [...checkAgainstBaseline(BASELINE, BASELINE), ...checkAgainstBudget(BASELINE, { drawCalls: 1 })];
    expect(describeChecks(checks).split("\n")).toHaveLength(checks.length);
  });
});

describe("checking that repeated things are drawn in batches", () => {
  it("passes many things drawn with about as many draw calls as few", () => {
    expect(checkBatched({ ...BASELINE, drawCalls: 42, triangles: 500_000 }, BASELINE)).toMatchObject({ metric: "drawCalls", passed: true, limit: "budget" });
  });

  it("fails many things that need clearly more draw calls than few", () => {
    expect(checkBatched({ ...BASELINE, drawCalls: 120 }, BASELINE).passed).toBe(false);
  });
});
