import { describe, expect, it } from "vitest";
import { hueOf, oklabOf } from "../../../../../src/presentation/battle/babylon/pixel/oklab";

describe("colours in Oklab", () => {
  it("run from black to white with no hue between them", () => {
    expect(oklabOf("#000000").map(Math.abs)).toEqual([0, 0, 0]);
    const [light, a, b] = oklabOf("#ffffff");
    expect(light).toBeCloseTo(1, 3);
    expect(Math.hypot(a, b)).toBeLessThan(1e-3);
  });

  it("keep a colour's hue however dark it is, and tell fire from a soul's green", () => {
    expect(hueOf("#ff8a24")).toBeCloseTo(hueOf("#7f4512"), 1);
    expect(Math.abs(hueOf("#ff8a24") - hueOf("#8ff0d0"))).toBeGreaterThan(1);
  });
});
