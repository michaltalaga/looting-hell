import { describe, expect, it } from "vitest";
import { LID } from "../../../../src/presentation/camp/road/tallyBoard";
import type { ChalkStroke } from "../../../../src/presentation/camp/road/tallyStrokes";
import { tallyStrokes } from "../../../../src/presentation/camp/road/tallyStrokes";

const isUpright = ({ from, to }: ChalkStroke) => Math.abs(to[1] - from[1]) > 2 * Math.abs(to[0] - from[0]);
const middleOf = ({ from, to }: ChalkStroke) => ({ right: (from[0] + to[0]) / 2, down: (from[1] + to[1]) / 2 });

describe("the tally on the coffin lid", () => {
  it("has a stroke for each mission, and none after somebody died", () => {
    for (const count of [0, 1, 7, 21, 143]) expect(tallyStrokes(count)).toHaveLength(count);
  });

  it("crosses four strokes out with every fifth", () => {
    const strokes = tallyStrokes(15);
    expect(strokes.map((stroke) => !isUpright(stroke))).toEqual(strokes.map((_, nth) => nth % 5 === 4));
    for (const last of [4, 9, 14]) {
      const across = strokes[last]!;
      for (const upright of strokes.slice(last - 4, last)) {
        const { right, down } = middleOf(upright);
        expect(across.from[0]).toBeLessThan(right);
        expect(across.to[0]).toBeGreaterThan(right);
        expect(Math.abs(middleOf(across).down - down)).toBeLessThan(Math.abs(upright.to[1] - upright.from[1]) / 2);
      }
    }
  });

  it("stays on the board however many there are, those of one bundle clear of the next one's", () => {
    for (const count of [5, 20, 21, 70, 71, 400]) {
      for (const { from, to } of tallyStrokes(count)) {
        for (const [right, down] of [from, to]) {
          expect(right).toBeGreaterThanOrEqual(0);
          expect(right).toBeLessThanOrEqual(LID.wide);
          expect(down).toBeGreaterThanOrEqual(0);
          expect(down).toBeLessThanOrEqual(LID.high);
        }
      }
    }
    const [first, second] = [0, 5].map((start) => tallyStrokes(20).slice(start, start + 5).flatMap(({ from, to }) => [from[1], to[1]])) as [number[], number[]];
    expect(Math.max(...first)).toBeLessThan(Math.min(...second));
  });

  it("leaves the strokes there already where they are as one more is added, until the board is full", () => {
    expect(tallyStrokes(20).slice(0, 7)).toEqual(tallyStrokes(7));
    expect(tallyStrokes(21)[0]).not.toEqual(tallyStrokes(20)[0]);
  });
});
