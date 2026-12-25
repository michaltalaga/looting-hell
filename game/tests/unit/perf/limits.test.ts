import { describe, expect, it } from "vitest";
import { checkAgainstBaseline, checkAgainstBudget, checkBatched, describeChecks, describeJump, jumpsFrom, type Metric } from "../../perf/limits.ts";
import type { Measurement } from "../../perf/measurement.ts";

const BASELINE: Measurement = { drawCalls: 40, triangles: 100_000, frameCpuMs: 4, makingReadyMs: 900, shaderPrograms: 10, bytesLoaded: 5_000_000, speedTestMs: 20 };

const failed = (checks: ReturnType<typeof checkAgainstBaseline>): Metric[] => checks.filter((check) => !check.passed).map((check) => check.metric);

describe("checking against the baseline", () => {
  it("passes a page that costs what its baseline did", () => {
    expect(failed(checkAgainstBaseline(BASELINE, BASELINE))).toEqual([]);
  });

  it("passes a page that costs less", () => {
    const cheaper = { ...BASELINE, drawCalls: 20, triangles: 50_000, shaderPrograms: 5, bytesLoaded: 1 };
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

  it("never fails on time, which depends on how busy the machine is", () => {
    const busyMachine = { ...BASELINE, frameCpuMs: 400, speedTestMs: 5 };
    expect(failed(checkAgainstBaseline(busyMachine, BASELINE))).toEqual([]);
    const checks = checkAgainstBaseline(BASELINE, BASELINE);
    expect(checks.map((check) => check.metric)).not.toContain("frameCpuMs");
    expect(checks.map((check) => check.metric)).not.toContain("speedTestMs");
    expect(checks.every((check) => check.limit === "baseline")).toBe(true);
  });
});

describe("pointing out a jump in time", () => {
  const metricsOf = (measured: Measurement) => jumpsFrom(measured, BASELINE).map(({ metric }) => metric);

  it("names each time that is many times its baseline's, and only those", () => {
    expect(metricsOf(BASELINE)).toEqual([]);
    expect(metricsOf({ ...BASELINE, makingReadyMs: 6300 })).toEqual(["makingReadyMs"]);
    expect(metricsOf({ ...BASELINE, frameCpuMs: 40, makingReadyMs: 6300 })).toEqual(["frameCpuMs", "makingReadyMs"]);
  });

  it("lets times vary as they do from run to run, and with how fast the machine is", () => {
    expect(metricsOf({ ...BASELINE, frameCpuMs: 9, makingReadyMs: 2700 })).toEqual([]);
    expect(metricsOf({ ...BASELINE, frameCpuMs: 16, makingReadyMs: 3600, speedTestMs: 80 })).toEqual([]);
    expect(metricsOf({ ...BASELINE, frameCpuMs: 9, makingReadyMs: 225, speedTestMs: 5 })).toEqual(["frameCpuMs"]);
  });

  it("names one that the page had nothing of before", () => {
    expect(jumpsFrom(BASELINE, { ...BASELINE, makingReadyMs: 0 }).map(({ metric }) => metric)).toEqual(["makingReadyMs"]);
  });

  it("says what was measured and what was to be expected", () => {
    const [jump] = jumpsFrom({ ...BASELINE, makingReadyMs: 12_600, speedTestMs: 40 }, BASELINE);
    expect(describeJump(jump!)).toMatch(/12600.*1800/);
  });
});

describe("checking against the budget", () => {
  it("checks only the costs the budget names", () => {
    const checks = checkAgainstBudget(BASELINE, { drawCalls: 40 });
    expect(checks.map((check) => check.metric)).toEqual(["drawCalls"]);
    expect(checks.every((check) => check.passed && check.limit === "budget")).toBe(true);
  });

  it("fails a cost over its hard limit, whatever the baseline allows", () => {
    expect(checkAgainstBudget({ ...BASELINE, drawCalls: 41 }, { drawCalls: 40 })).toMatchObject([{ metric: "drawCalls", passed: false }]);
    expect(checkAgainstBudget({ ...BASELINE, bytesLoaded: 6_000_000 }, { drawCalls: 40, bytesLoaded: 5_500_000 }).map((check) => check.passed)).toEqual([true, false]);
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
