import { describe, expect, it } from "vitest";
import type { Footprint } from "../../../src/domain/battle/footprint";
import { areNearer, cornersOf, covers, distanceTo, footprintOver, liesBetween, seenFrom, spotOf } from "../../../src/domain/battle/footprint";

/** A wall 4 m wide and 1 m deep in the middle of a field, turned so many degrees. */
const wall = (turn: number): Footprint => ({ at: { x: 10, z: 10 }, width: 4, depth: 1, turn });

describe("the ground under a thing", () => {
  it("is turned clockwise as seen from above", () => {
    const right = spotOf(wall(90), 2, 0);
    expect(right.x).toBeCloseTo(10);
    expect(right.z).toBeCloseTo(8);
    const front = spotOf(wall(90), 0, 0.5);
    expect(front.x).toBeCloseTo(10.5);
    expect(front.z).toBeCloseTo(10);
  });

  it("finds a spot of the board where the thing has it, whichever way it is turned", () => {
    for (const turn of [0, 60, 135, 300]) {
      const { x, z } = seenFrom(wall(turn), spotOf(wall(turn), 1.2, -0.3));
      expect(x).toBeCloseTo(1.2);
      expect(z).toBeCloseTo(-0.3);
    }
  });

  it("covers an area that lies along the board's sides from corner to corner", () => {
    const footprint = footprintOver({ x0: 1, z0: 2, x1: 5, z1: 4 });
    expect(cornersOf(footprint)).toEqual([{ x: 1, z: 2 }, { x: 5, z: 2 }, { x: 5, z: 4 }, { x: 1, z: 4 }]);
  });

  it("is as far from a spot as its nearest side or corner", () => {
    expect(distanceTo(wall(0), { x: 11, z: 10.2 })).toBe(0);
    expect(distanceTo(wall(0), { x: 10, z: 13 })).toBeCloseTo(2.5);
    expect(distanceTo(wall(90), { x: 10, z: 13 })).toBeCloseTo(1);
    expect(distanceTo(wall(0), { x: 15, z: 14.5 })).toBeCloseTo(5);
    expect(covers(wall(90), { x: 10, z: 11.9 })).toBe(true);
    expect(covers(wall(0), { x: 10, z: 11.9 })).toBe(false);
  });

  it("lies between two spots when the straight line from one to the other goes over it", () => {
    const [south, north] = [{ x: 11.5, z: 5 }, { x: 11.5, z: 15 }];
    expect(liesBetween(wall(0), south, north)).toBe(true);
    expect(liesBetween(wall(90), south, north)).toBe(false);
    expect(liesBetween(wall(45), south, north)).toBe(true);
    // The wall lies on the line, but further on than it goes.
    expect(liesBetween(wall(0), south, { x: 11.5, z: 9 })).toBe(false);
    expect(liesBetween(wall(0), { x: 5, z: 10 }, { x: 7, z: 10 })).toBe(false);
  });

  it("is nearer to another's than a distance by the gap between them, turned or not", () => {
    const beside = (gap: number, turn = 0): Footprint => ({ at: { x: 10, z: 11 + gap }, width: 4, depth: 1, turn });
    expect(areNearer(wall(0), beside(0.2), 0.3)).toBe(true);
    expect(areNearer(wall(0), beside(0.4), 0.3)).toBe(false);
    expect(areNearer(wall(0), beside(0), 0)).toBe(false);
    expect(areNearer(wall(0), beside(0.4, 90), 0)).toBe(true);
    // Corner to corner past each other: their unturned bounds overlap, they don't.
    expect(areNearer(wall(45), { ...wall(45), at: { x: 11.5, z: 11.5 } }, 0)).toBe(false);
  });
});

describe("ground of another shape than a rectangle", () => {
  /** An L, 6 m wide and 4 m deep, without its corner toward its own +X and +Z. */
  const outline = [{ x: -3, z: -2 }, { x: 3, z: -2 }, { x: 3, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 2 }, { x: -3, z: 2 }];

  it("covers what lies within its corners alone, whichever way it is turned", () => {
    for (const turn of [0, 35, 90, 200]) {
      const ground: Footprint = { at: { x: 10, z: 10 }, width: 6, depth: 4, turn, outline };
      for (const [x, z] of [[-2, 1], [-2, -1], [2, -1], [0.5, -0.5]] as const) expect(covers(ground, spotOf(ground, x, z))).toBe(true);
      for (const [x, z] of [[2, 1], [0.5, 0.5], [3.5, -1], [-2, 2.5]] as const) expect(covers(ground, spotOf(ground, x, z))).toBe(false);
    }
  });
});
