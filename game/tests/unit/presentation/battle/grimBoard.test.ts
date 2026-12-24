import { describe, expect, it } from "vitest";
import { grimBoard } from "../../../../src/presentation/battle/grimBoard";
import { boardOf } from "../../support/battleFixtures";

describe("a battlefield made grim", () => {
  it("lies on dead ground in a darker light, with everything on it where it was", () => {
    for (const soil of ["grass", "earth"] as const) {
      const board = boardOf({ soil, mood: { sky: "#ffffff", fog: "#ffffff", darkness: 0 } });
      const { soil: ground, mood, ...rest } = grimBoard(board);
      expect(ground).not.toBe(soil);
      expect(mood.darkness).toBeGreaterThan(board.mood.darkness);
      const { soil: _soil, mood: _mood, ...before } = board;
      expect(rest).toEqual(before);
      expect(grimBoard(board).pieces).toBe(board.pieces);
    }
  });

  it("leaves hell's own ground as it is", () => {
    expect(grimBoard(boardOf({ soil: "brimstone" })).soil).toBe("brimstone");
  });

  it("is made once, so what is drawn for it isn't drawn anew every frame", () => {
    const board = boardOf();
    expect(grimBoard(board)).toBe(grimBoard(board));
  });
});
