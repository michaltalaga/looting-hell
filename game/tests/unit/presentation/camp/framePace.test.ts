import { describe, expect, it } from "vitest";
import { keepsTime, neverJumps } from "../../../../src/presentation/camp/framePace";

const lasting = (steps: readonly number[]) => steps.reduce((sum, step) => sum + step, 0);

describe("the pace of what moves in the camp", () => {
  it("is the time that passed, in one step, while frames come quickly", () => {
    for (const pace of [neverJumps, keepsTime]) expect(pace(0.02)).toEqual([0.02]);
  });

  it("goes on by one short step for a player whose frame came late", () => {
    const [step, ...more] = neverJumps(3);
    expect(more).toEqual([]);
    expect(step).toBeLessThan(0.2);
  });

  it("makes up all the time that passed for a program, never by a longer step than a player sees", () => {
    const steps = keepsTime(0.43);
    expect(lasting(steps)).toBeCloseTo(0.43);
    expect(Math.max(...steps)).toBeLessThanOrEqual(lasting(neverJumps(0.43)));
  });

  it("still shows a program some of the way, however late the frames are", () => {
    expect(lasting(keepsTime(600))).toBeLessThan(1);
  });
});
