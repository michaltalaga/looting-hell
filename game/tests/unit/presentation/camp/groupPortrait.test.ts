import { describe, expect, it } from "vitest";
import { groupPortraits, largestIn } from "../../../../src/presentation/camp/groupPortrait";
import type { Stand } from "../../../../src/presentation/camp/groupPortrait";
import { sitters } from "./sitters";

/** Two whose faces are nearer than this, in metres, hide one another. */
const FACE = 0.3;
/** The longest a row may be for each row there is, before a band looks lined up. */
const A_LINE = 4;

const rowsOf = (stands: readonly Stand[]) => new Set(stands.map(({ row }) => row)).size;
const square = (count: number, hurt = 0) => largestIn(groupPortraits(sitters(count, hurt)), 1, 1);

describe("a band standing together", () => {
  it.each([1, 2, 5, 6, 12, 20])("has all of %i in the picture, nobody's face behind another's, in whatever rows", (count) => {
    for (const { stands, wide, high } of groupPortraits(sitters(count))) {
      expect(new Set(stands.map(({ id }) => id)).size).toBe(count);
      for (const { x, up } of stands) {
        expect(Math.abs(x)).toBeLessThan(wide / 2);
        expect(up).toBeLessThan(high);
      }
      const gaps = stands.flatMap((one, index) => stands.slice(index + 1).filter(({ row }) => row - one.row < 2).map((other) => Math.abs(one.x - other.x)));
      expect(Math.min(Infinity, ...gaps)).toBeGreaterThan(FACE);
    }
  });

  it("has its leader in the middle of the front row, and the hurt, who are lower, in front too", () => {
    const front = square(6, 2).stands.filter(({ row }) => row === 0);
    expect(front.map(({ id }) => id).toSorted()).toEqual(["0", "1", "5"]);
    expect(front.toSorted((a, b) => a.x - b.x)[1]?.id).toBe("5");
  });

  it("draws those behind further up and smaller", () => {
    const farthest = square(12).stands.toSorted((a, b) => b.row - a.row)[0];
    expect(farthest?.up).toBeGreaterThan(0);
    expect(farthest?.scale).toBeLessThan(1);
  });

  it("stands in fewer rows in a wide place than in a narrow one, so that everybody is as large as can be", () => {
    const ways = groupPortraits(sitters(12));
    expect(rowsOf(largestIn(ways, 5, 1).stands)).toBeLessThan(rowsOf(largestIn(ways, 1, 1).stands));
  });

  it("never stands in a long line, however wide its place", () => {
    for (const count of [6, 12, 20]) {
      const { stands } = largestIn(groupPortraits(sitters(count)), 100, 1);
      expect(stands.filter(({ row }) => row === 0).length).toBeLessThanOrEqual(A_LINE * rowsOf(stands));
    }
  });

  it("takes up no width where there is nobody", () => {
    expect(groupPortraits([]).map(({ stands, wide }) => [stands.length, wide])).toEqual([[0, 0]]);
  });
});
