import { describe, expect, it } from "vitest";
import { HEAP_REACH, heaped } from "../../../../../src/presentation/camp/loot/heaped";
import type { Lying, Rest } from "../../../../../src/presentation/camp/loot/heaped";

const CUP: Lying = { wide: 0.1, deep: 0.25, high: 0.1 };
const PAINTING: Lying = { wide: 0.7, deep: 0.08, high: 0.9, stands: true };
const CHEST: Lying = { wide: 0.6, deep: 0.4, high: 0.4, stands: true };

/** Whether two things lie so far apart that neither can be over the other, whichever way they are turned. */
const areApart = (one: Lying, there: Rest, other: Lying, elsewhere: Rest) => Math.hypot(there.x - elsewhere.x, there.z - elsewhere.z) > (Math.hypot(one.wide, one.deep) + Math.hypot(other.wide, other.deep)) / 2;

describe("a heap of things", () => {
  it("begins on the ground, what stands at the back and what lies before it, where it is seen", () => {
    const [painting, cup] = heaped([PAINTING, CUP]) as [Rest, Rest];
    expect([painting.high, cup.high]).toEqual([0, 0]);
    expect(cup.z).toBeLessThan(painting.z);
  });

  it("has nothing at the height of something else unless it lies beside it", () => {
    const things = [CHEST, CUP, PAINTING, CUP, CHEST, CUP, CUP, PAINTING, CUP, CUP];
    const rests = heaped(things);
    for (const [index, rest] of rests.entries()) {
      for (const [below, under] of rests.slice(0, index).entries()) {
        const [thing, first] = [things[index]!, things[below]!];
        const isOver = rest.high >= under.high + first.high - 1e-6;
        const isUnder = under.high >= rest.high + thing.high - 1e-6;
        // Two that share a height may only be near each other if they still don't share any ground.
        if (!isOver && !isUnder && !areApart(thing, rest, first, under)) expect(Math.hypot(rest.x - under.x, rest.z - under.z), `${index} and ${below}`).toBeGreaterThan(0.07);
      }
    }
  });

  it("stays within its ground and low, however much is thrown there", () => {
    const rests = heaped(Array.from({ length: 24 }, (_, index) => [CUP, CUP, PAINTING, CHEST][index % 4]!));
    for (const { x, z, high } of rests) {
      expect(Math.hypot(x, z)).toBeLessThan(HEAP_REACH);
      expect(high).toBeLessThan(2.2);
    }
    // Small things alone lie side by side, not in a tower.
    for (const { high } of heaped(Array.from({ length: 6 }, () => CUP))) expect(high).toBe(0);
  });

  it("leaves whatever lies there already as it is", () => {
    const things = [PAINTING, CUP, CHEST, CUP];
    expect(heaped(things).slice(0, 2)).toEqual(heaped(things.slice(0, 2)));
  });
});
