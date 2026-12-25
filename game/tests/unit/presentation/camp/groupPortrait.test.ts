import { describe, expect, it } from "vitest";
import { groupPortrait, metreIn } from "../../../../src/presentation/camp/groupPortrait";
import type { Sitter, Stand } from "../../../../src/presentation/camp/groupPortrait";

const WIDE = 2.5;
const SQUARE = 1;
/** Two whose faces are nearer than this, in metres, hide one another. */
const FACE = 0.3;

/** A band of so many, its leader the last of them and the first `hurt` down on a knee. */
const band = (count: number, hurt = 0): readonly Sitter[] => Array.from({ length: count }, (_, index) => ({ id: String(index), leads: index === count - 1, low: index < hurt }));
const rowsOf = (stands: readonly Stand[]) => new Set(stands.map(({ row }) => row)).size;

describe("a band standing together", () => {
  it.each([1, 2, 5, 6, 12, 20])("has all of %i in the picture, nobody's face behind another's", (count) => {
    for (const aspect of [WIDE, SQUARE]) {
      const { stands, wide, high } = groupPortrait(band(count), aspect);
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
    const { stands } = groupPortrait(band(6, 2), SQUARE);
    const front = stands.filter(({ row }) => row === 0);
    expect(front.map(({ id }) => id).toSorted()).toEqual(["0", "1", "5"]);
    expect(front.toSorted((a, b) => a.x - b.x)[1]?.id).toBe("5");
  });

  it("draws those behind further up and smaller", () => {
    const { stands } = groupPortrait(band(12), SQUARE);
    const farthest = stands.toSorted((a, b) => b.row - a.row)[0];
    expect(farthest?.up).toBeGreaterThan(0);
    expect(farthest?.scale).toBeLessThan(1);
  });

  it("stands in fewer rows in a wide place than in a narrow one, so that everybody is as large as can be", () => {
    expect(rowsOf(groupPortrait(band(12), 5).stands)).toBeLessThan(rowsOf(groupPortrait(band(12), SQUARE).stands));
  });

  it("shows one alone no larger than those of a small band in a place as narrow", () => {
    const metre = (count: number) => metreIn(groupPortrait(band(count), SQUARE), 200, 200);
    expect(metre(1)).toBe(metre(3));
    expect(metre(1)).toBeLessThan(200 / 1.85);
  });
});
