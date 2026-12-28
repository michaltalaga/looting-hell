import { describe, expect, it } from "vitest";
import { lengthTold } from "../../../../src/application/battle/tactics/lengths";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf } from "../../support/battleFixtures";

const board = boardOf({ width: 10, depth: 10 });

describe("how far something is, as the player is told", () => {
  it("is counted in steps where the ground shows its cells", () => {
    const hexes = new HexSpace(board);
    expect([0, 1, 6].map((steps) => lengthTold(steps, hexes))).toEqual(["0 steps", "1 step", "6 steps"]);
  });

  it("is in metres on ground without any, to a tenth of one, a step as long as from hex to hex", () => {
    const free = new FreeSpace(board);
    expect(free.metresAStep).toBe(new HexSpace(board).metresAStep);
    expect([0, 1, 5.37].map((steps) => lengthTold(steps, free))).toEqual(["0 m", "1.2 m", "6.4 m"]);
  });
});
