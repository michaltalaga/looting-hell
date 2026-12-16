import { describe, expect, it } from "vitest";
import { RollingMeter } from "../../../../../src/presentation/battle/babylon/physics/bench/rollingMeter.ts";

describe("RollingMeter", () => {
  it("reads nothing before any reading", () => {
    const meter = new RollingMeter(3);
    expect([meter.average(), meter.peak()]).toEqual([0, 0]);
  });

  it("averages and peaks over the last readings only", () => {
    const meter = new RollingMeter(3);
    for (const reading of [9, 1, 2, 3]) meter.add(reading);
    expect(meter.average()).toBe(2);
    expect(meter.peak()).toBe(3);
  });
});
