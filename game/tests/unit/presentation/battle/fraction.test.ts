import { describe, expect, it } from "vitest";
import { fractionOf } from "../../../../src/presentation/battle/fraction";

/** The names of a band's fighters, numbered as the game numbers them. */
const band = (count: number) => Array.from({ length: count }, (_, index) => `wb-k3x9-f${index + 1}`);
/** How far apart the nearest two of these numbers are, 1 being 0 again. */
function nearest(numbers: readonly number[]): number {
  const sorted = numbers.toSorted((one, other) => one - other);
  return Math.min(...sorted.map((number, index) => (index === 0 ? number + 1 - sorted.at(-1)! : number - sorted[index - 1]!)));
}

describe("the number of a word", () => {
  it("is always the same, from 0 to 1", () => {
    for (const name of [...band(15), "", "leader"]) {
      expect(fractionOf(name)).toBe(fractionOf(name));
      expect(fractionOf(name)).toBeGreaterThanOrEqual(0);
      expect(fractionOf(name)).toBeLessThan(1);
    }
  });

  it("is well apart from the others' for words numbered one after another", () => {
    for (const count of [2, 5, 9, 15]) expect(nearest(band(count).map((name) => fractionOf(name))), `${count} fighters`).toBeGreaterThan(0.2 / count);
  });
});
