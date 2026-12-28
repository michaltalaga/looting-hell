import { describe, expect, it } from "vitest";
import { chanceOf, likeliest } from "../../../balance/numbers/logistic.ts";
import { mean, quantile, shareOf, strays } from "../../../balance/numbers/ranges.ts";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";

describe("numbers worked out of many tries", () => {
  it("finds the numbers that things really happened by, and keeps what was never tried where it was", () => {
    const random = new SeededRandom(3);
    const [even, slope] = [-0.5, 2];
    const tries = Array.from({ length: 4000 }, () => {
      const x = random.next() * 4 - 2;
      return { x, cameOff: random.next() < chanceOf(even + slope * x) };
    });
    const found = likeliest([0, 0, 7], [0.01, 0.01, 1], ([at = 0, by = 0]) => tries.map(({ x, cameOff }) => ({ cameOff, lean: at + by * x, of: [0, 1], slopes: [1, x] })));
    expect(found[0]).toBeCloseTo(even, 0);
    expect(found[1]).toBeCloseTo(slope, 0);
    expect(found[2]).toBeCloseTo(7);
  });

  it("doesn't run off where everything came off", () => {
    const [at = 0] = likeliest([0], [1], ([lean = 0]) => Array.from({ length: 50 }, () => ({ cameOff: true, lean, of: [0], slopes: [1] })));
    expect(at).toBeGreaterThan(1);
    expect(at).toBeLessThan(10);
  });

  it("says between what a share lies: closer the more tries there were, and never beyond none and all", () => {
    const [few, many] = [shareOf(2, 10), shareOf(200, 1000)];
    expect([few.value, many.value]).toEqual([0.2, 0.2]);
    expect(few.low).toBeLessThan(many.low);
    expect(few.high).toBeGreaterThan(many.high);
    expect(shareOf(0, 20)).toMatchObject({ value: 0, low: 0 });
    expect(shareOf(0, 20).high).toBeGreaterThan(0);
    expect(shareOf(0, 0)).toEqual({ value: 0, low: 0, high: 1 });
  });

  it("finds what lies in the middle, or at any share of the way", () => {
    expect([quantile([4, 1, 3, 2], 0), quantile([4, 1, 3, 2], 0.5), quantile([4, 1, 3, 2], 1)]).toEqual([1, 2.5, 4]);
    expect([mean([]), mean([1, 2, 6])]).toEqual([0, 3]);
  });

  it("tells how far a number strays with other tries, so that it holds the true one", () => {
    const random = new SeededRandom(8);
    const tries = Array.from({ length: 200 }, () => random.next());
    const [range] = strays(tries, 100, random, (drawn) => [mean(drawn)]);
    expect(range?.low).toBeLessThan(0.5);
    expect(range?.high).toBeGreaterThan(0.5);
    expect((range?.high ?? 1) - (range?.low ?? 0)).toBeLessThan(0.2);
  });
});
