import { describe, expect, it } from "vitest";
import { CountedSteps } from "../../../../../../src/presentation/camp/onFoot/carrying/countedSteps";

const STEPS = { stride: 1.4, settles: 0.2 };
/** With both feet under them, be it after a step of the left foot or of the right one. */
const isSettled = (rounds: number) => Math.abs(((rounds - STEPS.settles) * 2) - Math.round((rounds - STEPS.settles) * 2)) < 1e-6;

describe("steps counted along a way", () => {
  it("are about as long as the legs, with both feet under them wherever they stop, whatever the order of the stops", () => {
    const stops = [3.3, 7.9, 5];
    const steps = CountedSteps.from(1, STEPS, stops);
    for (const at of [1, ...stops]) expect(isSettled(steps.at(at)), `at ${at}`).toBe(true);
    expect(6.9 / (steps.at(7.9) - steps.at(1))).toBeCloseTo(STEPS.stride, 0);
  });

  it("are the same at a place whether one gets there forth or back, so no foot slides either way", () => {
    const steps = CountedSteps.from(0, STEPS, [10]);
    const forth = [2, 4, 6, 8].map((at) => steps.at(at));
    expect(forth).toEqual(forth.toSorted((one, other) => one - other));
    expect([8, 6, 4, 2].map((at) => steps.at(at)).toReversed()).toEqual(forth);
  });

  it("take one at least to somewhere very near", () => {
    const steps = CountedSteps.from(0, STEPS, [0.1]);
    expect(steps.at(0.1) - steps.at(0)).toBeCloseTo(0.5);
  });

  it("go on without a jump where another way is taken, up to other stops", () => {
    const before = CountedSteps.from(0, STEPS, [10]);
    const turned = before.turnedAt(4.3, [6, 12.5]);
    for (const at of [0, 2, 4.3]) expect(turned.at(at)).toBeCloseTo(before.at(at));
    for (const at of [6, 12.5]) expect(isSettled(turned.at(at)), `at ${at}`).toBe(true);
  });
});
