import { describe, expect, it } from "vitest";
import { parchment, planks } from "../../../tools/missionBoard/paint.ts";
import type { Painting } from "../../../tools/missionBoard/paint.ts";

const alphaAt = ({ width, pixels }: Painting, x: number, y: number) => pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3];

/** Painted small, as painting them whole takes seconds. */
const STEP = 8;

describe("the missions board's pictures", () => {
  it("tears a sheet of parchment out of nothing: solid in the middle, see-through round it, and another for each seed", () => {
    const sheet = parchment(1, STEP);
    expect(alphaAt(sheet, sheet.width / 2, sheet.height / 2)).toBe(255);
    for (const [x, y] of [[0, 0], [sheet.width - 1, 0], [0, sheet.height - 1], [sheet.width - 1, sheet.height - 1]] as const) expect(alphaAt(sheet, x, y)).toBe(0);
    expect(Buffer.from(parchment(1, STEP).pixels).equals(Buffer.from(sheet.pixels))).toBe(true);
    expect(Buffer.from(parchment(2, STEP).pixels).equals(Buffer.from(sheet.pixels))).toBe(false);
  });

  it("fills the whole board with planks", () => {
    const board = planks(1, STEP);
    expect(board.pixels).toHaveLength(board.width * board.height * 4);
    expect(alphaAt(board, 0, 0)).toBe(255);
    expect(alphaAt(board, board.width - 1, board.height - 1)).toBe(255);
  });
});
