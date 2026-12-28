import { describe, expect, it } from "vitest";
import { inSteps } from "../../../../src/presentation/dom/wheelSteps";

/** The steps that these turns make, one after another. */
function stepsOf(...turns: readonly number[]): readonly number[] {
  let made = 0;
  const turn = inSteps((way) => {
    made = way;
  });
  return turns.map((notches) => {
    made = 0;
    turn(notches);
    return made;
  });
}

describe("the steps a wheel is turned in", () => {
  it("are one for each push of a mouse's wheel, however far the system has it scroll", () => {
    expect(stepsOf(1, 1, -1, 0.67, 2.5)).toEqual([1, 1, -1, 1, 1]);
  });

  it("are one for each notch that a touchpad's finer turns add up to, begun anew the other way", () => {
    expect(stepsOf(0.25, 0.25, 0.25, 0.25, 0.25)).toEqual([0, 0, 0, 1, 0]);
    expect(stepsOf(0.4, 0.4, -0.4, -0.4, -0.4)).toEqual([0, 0, 0, 0, -1]);
  });
});
