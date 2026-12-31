import { describe, expect, it } from "vitest";
import { grimBoard } from "../../../../src/presentation/battle/grimBoard";
import { shownBoard } from "../../support/battleShown";

describe("a battlefield made grim", () => {
  it("lies on dead ground in a darker light, with everything on it where it was", () => {
    for (const soil of ["grass", "earth"] as const) {
      const board = shownBoard({ soil, mood: { sky: "#ffffff", fog: "#ffffff", darkness: 0 } });
      const { soil: ground, mood, ...rest } = grimBoard(board);
      expect(ground).not.toBe(soil);
      expect(mood.darkness).toBeGreaterThan(board.mood.darkness);
      const { soil: _soil, mood: _mood, ...before } = board;
      expect(rest).toEqual(before);
      expect(grimBoard(board).pieces).toBe(board.pieces);
    }
  });

  it("keeps the colours of the place, its mist and what lies round it", () => {
    const own = { around: "night", colours: { shadows: "#203040", lights: "#c0b090", contrast: 110, vividness: 90 }, mist: { colour: "#808080", thickness: 40, height: 0.6 } } as const;
    expect(grimBoard(shownBoard({ soil: "grass", mood: { sky: "#ffffff", fog: "#ffffff", darkness: 0, ...own } })).mood).toMatchObject(own);
  });

  it("leaves hell's own ground as it is", () => {
    expect(grimBoard(shownBoard({ soil: "brimstone" })).soil).toBe("brimstone");
  });

  it("is made once, so what is drawn for it isn't drawn anew every frame", () => {
    const board = shownBoard();
    expect(grimBoard(board)).toBe(grimBoard(board));
  });
});
