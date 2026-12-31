import { describe, expect, it } from "vitest";
import { atPace } from "../../../../../../src/presentation/camp/onFoot/going/atPace";
import type { Footing } from "../../../../../../src/presentation/figures/footwork";

const ROUND = 40;
const steps: readonly Footing[] = Array.from({ length: 121 }, (_, index) => ({ x: index * 0.02, z: 1, heading: index * 0.01, round: (index / ROUND) % 1, share: 1 }));

describe("steps taken at another pace", () => {
  it.each([0.8, 1.25])("begins and ends in the same places, at %d of the pace, and takes so much longer or shorter", (pace) => {
    const paced = atPace(steps, pace);
    expect(paced[0]).toEqual(steps[0]);
    expect(paced.at(-1)).toMatchObject({ x: expect.closeTo(2.4), heading: expect.closeTo(1.2) });
    expect((paced.length - 1) * pace).toBeCloseTo(steps.length - 1, 0);
  });

  it.each([0.7, 1.3])("has each part of a round of steps where it was on the ground, at %d of the pace, so that no foot slides", (pace) => {
    for (const { x, round } of atPace(steps, pace)) {
      const rounds = x / 0.02 / ROUND;
      const off = Math.abs(rounds - Math.floor(rounds) - round);
      expect(Math.min(off, 1 - off)).toBeCloseTo(0, 5);
    }
  });

  it("leaves steps at their usual pace, and no steps at all, as they are", () => {
    expect(atPace(steps, 1)).toBe(steps);
    expect(atPace([], 0.7)).toEqual([]);
  });
});
