import { describe, expect, it } from "vitest";
import { furthestStep, steppedOn, stepToStrike } from "../../../../src/presentation/battle/babylon/strikeStep";

const NEXT = 1.6;

describe("the step a strike is made with", () => {
  it("goes in with a short weapon and back with a long one, so that either ends just short of the target's middle", () => {
    expect(stepToStrike(NEXT, 0.8)).toBeGreaterThan(0);
    expect(stepToStrike(NEXT, 3)).toBeLessThan(0);
    for (const reach of [0.8, 1.5, 3, 12]) {
      const lands = stepToStrike(NEXT, reach) + reach;
      expect(lands).toBeLessThan(NEXT);
      expect(lands).toBeGreaterThan(NEXT - 0.3);
    }
  });

  it("isn't made at a target too far off to step to, however near what it holds would let it come", () => {
    expect(stepToStrike(9, 1)).toBe(0);
    expect(furthestStep(9, 1)).toBeGreaterThan(5);
  });
});

describe("stepping", () => {
  const FRAME = 1 / 60;
  function walkOf(wanted: number, seconds: number): number[] {
    const steps = [0];
    for (let left = seconds; left > 0; left -= FRAME) steps.push(steppedOn(steps.at(-1)!, wanted, left, FRAME));
    return steps;
  }

  it.each([0.6, -0.6, -4])("goes smoothly to a step of %d metres, and is back by the end", (wanted) => {
    const steps = walkOf(wanted, 1.1);
    expect(steps[Math.round(0.3 / FRAME)]).toBeCloseTo(wanted, 5);
    expect(Math.abs(steps.at(-1)!)).toBeLessThan(Math.abs(wanted) / 10);
    const jumps = steps.slice(1).map((step, index) => Math.abs(step - steps[index]!));
    expect(Math.max(...jumps)).toBeLessThan(Math.max(0.1, Math.abs(wanted) / 10));
  });

  it("goes back to the spot when the strike is cut short", () => {
    expect(steppedOn(0.5, 0, 0, 1)).toBe(0);
  });
});
