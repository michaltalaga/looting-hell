import { describe, expect, it } from "vitest";
import type { Picture } from "../../../src/presentation/picture";
import { bareSheet } from "../../../tools/hellMap/bareSheet.ts";

const SIZE = 120;
/** The map's parchment, and the somewhat darker one of the empty sheet, which has a crack in it. */
const PAPER = [210, 180, 130];
const DARKER = [190, 163, 118];
const CRACK = [130, 112, 80];
const STAIN = [140, 120, 85];
const PAINT = [60, 20, 10];

const picture = (colourAt: (x: number, y: number) => readonly number[]): Picture => ({
  width: SIZE,
  height: SIZE,
  pixels: Uint8ClampedArray.from(Array.from({ length: SIZE ** 2 }, (_, at) => colourAt(at % SIZE, Math.floor(at / SIZE))).flat()),
});
const isIn = (x: number, y: number, from: number, to: number) => x >= from && x < to && y >= from && y < to;
/** Something large painted in the middle, left pale at its heart; beside it a stain; and a strip at the edge that is torn off. */
const map = picture((x, y) => [...(isIn(x, y, 40, 80) && !isIn(x, y, 55, 65) ? PAINT : isIn(x, y, 100, 112) ? STAIN : PAPER), x < 5 ? 0 : 255]);
const empty = picture((_, y) => [...(y === 60 ? CRACK : DARKER), 255]);
const bare = bareSheet(map, empty);
const at = (x: number, y: number) => [...bare.pixels.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)] as [number, number, number, number];

describe("a map's parchment before anything was drawn on it", () => {
  it("covers all that is drawn, what is pale within it too, and nothing beside it", () => {
    expect([at(42, 42)[3], at(60, 60)[3], at(78, 78)[3]]).toEqual([255, 255, 255]);
    expect([at(10, 10)[3], at(106, 106)[3], at(2, 60)[3]]).toEqual([0, 0, 0]);
  });

  it("has the tone of the map's own parchment, with the cracks of the empty sheet", () => {
    for (const [colour, own] of PAPER.entries()) expect(Math.abs((at(60, 50)[colour] as number) - own)).toBeLessThan(12);
    expect(at(60, 60)[0]).toBeLessThan(at(60, 50)[0] - 20);
  });
});
