import { describe, expect, it } from "vitest";
import { pixelled } from "../../../../src/presentation/dom/board/pixels";
import type { Paints } from "../../../../src/presentation/dom/board/pixels";
import type { Rgb } from "../../../../src/presentation/picture";

const INK: Rgb = [28, 17, 11];
const RED: Rgb = [160, 40, 25];
const GREEN: Rgb = [110, 115, 60];
const PRINT: Paints = { ink: INK, colours: [RED, GREEN], onPaper: true };
const ACROSS = 4;

/** One art pixel of a picture, some of its points in the first colour and the rest in the second. */
function pixelOf(first: Rgb, points: number, rest: Rgb, paints: Paints, alpha = 255): readonly number[] {
  const colours = Array.from({ length: ACROSS * ACROSS }, (_, index) => [...(index < points ? first : rest), alpha]);
  return [...pixelled({ width: ACROSS, height: ACROSS, pixels: new Uint8ClampedArray(colours.flat()) }, ACROSS, paints).pixels];
}

describe("a picture made into pixel art", () => {
  it("has a pixel for each square of points, in one of the few colours, whatever shade is there", () => {
    const made = pixelled({ width: 8, height: 4, pixels: new Uint8ClampedArray(Array.from({ length: 32 }, (_, index) => (index % 8 < 4 ? [170, 60, 40, 255] : [100, 120, 70, 255])).flat()) }, ACROSS, PRINT);
    expect([made.width, made.height]).toEqual([2, 1]);
    expect([...made.pixels]).toEqual([...RED, 255, ...GREEN, 255]);
  });

  it("draws a line where enough of a pixel is ink, and else the colour beside it, not a mud of both", () => {
    expect(pixelOf([20, 15, 10], 10, RED, PRINT)).toEqual([...INK, 255]);
    expect(pixelOf([20, 15, 10], 4, RED, PRINT)).toEqual([...RED, 255]);
  });

  it("leaves out a print's paper and whatever is see-through, but keeps pale colours where there is no paper to leave out", () => {
    const paper: Rgb = [240, 236, 226];
    expect(pixelOf(paper, 16, paper, PRINT)[3]).toBe(0);
    expect(pixelOf(RED, 16, RED, PRINT, 60)[3]).toBe(0);
    expect(pixelOf(paper, 16, paper, { colours: [[220, 203, 164], RED] })).toEqual([220, 203, 164, 255]);
  });
});
