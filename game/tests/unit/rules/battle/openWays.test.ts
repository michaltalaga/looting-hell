import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { closesNoWay, reachableFrom } from "../../../../src/rules/battle/tactics/openWays";
import { boardOf, obstacleOn } from "../../support/battleFixtures";

const FROM = { x: 3, z: 10 };
/** A wall right across the board with a gap one hex wide, or two gaps. */
const walled = (...gaps: readonly (readonly [number, number])[]) => {
  const ends = [-1, ...gaps.flat(), 21];
  const walls = Array.from({ length: ends.length / 2 }, (_, wall) => obstacleOn({ x0: 9, z0: ends[2 * wall] as number, x1: 11, z1: ends[2 * wall + 1] as number }));
  return new HexSpace(boardOf({ obstacles: walls }));
};
/** What is meant by it: nobody misses the cell, but for whoever wanted to go to it. */
const everythingElseIsReached = (cell: Point, space: HexSpace, closed: readonly Point[]) => {
  const before = reachableFrom(FROM, space, Infinity, closed);
  return before.some(({ to }) => space.sameCell(to, cell)) && reachableFrom(FROM, space, Infinity, [...closed, cell]).length === before.length - 1;
};

describe("whether something can lie on a cell in nobody's way", () => {
  it.each([
    ["with one gap in a wall", walled([9, 11.4])],
    ["with two gaps in it", walled([4, 6.4], [14, 16.4])],
  ])("says of every cell what closing it comes to, %s", (_, space) => {
    const closed = space.cells.filter((cell) => cell.x > 12 && cell.x < 13);
    const told = space.cells.map((cell) => closesNoWay(cell, FROM, space, closed));
    expect(told).toEqual(space.cells.map((cell) => everythingElseIsReached(cell, space, closed)));
    expect(new Set(told)).toEqual(new Set([true, false]));
  });
});
