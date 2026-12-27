import { describe, expect, it } from "vitest";
import { armSwingOf, ownGait } from "../../../../../src/presentation/camp/onFoot/ownWalk";

const BAND = Array.from({ length: 12 }, (_, index) => `mob-f${index}`);
const ROUNDS = 1.2;
/** Two whose steps are this much apart, in rounds a second, are out of step again within a few seconds, whenever they come to be in it. */
const TELLS_APART = 0.005;

describe("how each of a band walks", () => {
  it("gets all of them as far in the same time", () => {
    for (const id of BAND) {
      const { rounds, length = NaN } = ownGait(id, ROUNDS);
      expect(rounds * length, id).toBeCloseTo(ROUNDS);
    }
  });

  it("is no two's alike, and always the same", () => {
    const quickest = BAND.map((id) => ownGait(id, ROUNDS).rounds).toSorted((one, other) => one - other);
    expect(Math.min(...quickest.slice(1).map((rounds, index) => rounds - quickest[index]!))).toBeGreaterThan(TELLS_APART);
    expect(new Set(BAND.map((id) => JSON.stringify(armSwingOf(id)))).size).toBe(BAND.length);
    expect(BAND.map((id) => ownGait(id, ROUNDS))).toEqual(BAND.map((id) => ownGait(id, ROUNDS)));
  });
});
