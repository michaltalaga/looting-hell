import { describe, expect, it } from "vitest";
import { turnedToward } from "../../../../src/presentation/battle/turning";

describe("turning to face another way", () => {
  it("goes no further at a time than it may, and stops where it is bound", () => {
    expect(turnedToward(0, 1, 0.4)).toBeCloseTo(0.4);
    expect(turnedToward(0.9, 1, 0.4)).toBe(1);
  });

  it("takes the short way round", () => {
    expect(turnedToward(3, -3, 0.1)).toBeCloseTo(3.1);
    expect(turnedToward(-3, 3, 0.1)).toBeCloseTo(-3.1);
  });
});
