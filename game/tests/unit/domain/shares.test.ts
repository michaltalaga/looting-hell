import { describe, expect, it } from "vitest";
import { between, eased, shareOf, within } from "../../../src/domain/shares";

describe("shares", () => {
  it("stay between nothing and all of it", () => {
    expect([-3, 0, 0.4, 1, 7].map(within)).toEqual([0, 0, 0.4, 1, 1]);
  });

  it("are numbers kept between two others", () => {
    expect([1, 2, 3, 9].map((value) => between(value, 2, 4))).toEqual([2, 2, 3, 4]);
  });

  it("say how far a value has come, whichever way it goes", () => {
    expect([1, 2, 3, 4, 5].map((value) => shareOf(value, 2, 4))).toEqual([0, 0, 0.5, 1, 1]);
    expect([5, 4, 3, 2, 1].map((value) => shareOf(value, 4, 2))).toEqual([0, 0, 0.5, 1, 1]);
  });

  it("have come all of a way of no length as soon as they are there", () => {
    expect([1, 2, 3].map((value) => shareOf(value, 2, 2))).toEqual([0, 1, 1]);
  });

  it("ease from nothing to all of it, slowest at both ends", () => {
    const steps = [0, 0.1, 0.5, 0.6, 0.9, 1].map(eased);
    expect(steps[0]).toBe(0);
    expect(steps.at(-1)).toBe(1);
    expect(steps[2]).toBeCloseTo(0.5);
    const [start, middle, end] = [[0, 1], [2, 3], [4, 5]].map(([from, to]) => (steps[to!] ?? 0) - (steps[from!] ?? 0));
    expect(middle).toBeGreaterThan(start!);
    expect(start).toBeCloseTo(end!);
    expect([eased(-2), eased(3)]).toEqual([0, 1]);
  });
});
