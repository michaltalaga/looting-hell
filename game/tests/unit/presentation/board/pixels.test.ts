import { describe, expect, it } from "vitest";
import { pixelled } from "../../../../src/presentation/dom/board/pixels";
import type { Colour, Paints } from "../../../../src/presentation/dom/board/pixels";

const INK: Colour = [28, 17, 11];
const RED: Colour = [160, 40, 25];
const GREEN: Colour = [110, 115, 60];
const PRINT: Paints = { ink: INK, colours: [RED, GREEN], onPaper: true };
const ACROSS = 4;

/** One art pixel of a picture, some of its points in the first colour and the rest in the second. */
function pixelOf(first: Colour, points: number, rest: Colour, paints: Paints, alpha = 255): readonly number[] {
  const colours = Array.from({ length: ACROSS * ACROSS }, (_, index) => [...(index < points ? first : rest), alpha]);
  return [...pixelled({ wide: ACROSS, high: ACROSS, bytes: new Uint8ClampedArray(colours.flat()) }, ACROSS, paints).bytes];
}

describe("a picture made into pixel art", () => {
  it("has a pixel for each square of points, in one of the few colours, whatever shade is there", () => {
    const made = pixelled({ wide: 8, high: 4, bytes: new Uint8ClampedArray(Array.from({ length: 32 }, (_, index) => (index % 8 < 4 ? [170, 60, 40, 255] : [100, 120, 70, 255])).flat()) }, ACROSS, PRINT);
    expect([made.wide, made.high]).toEqual([2, 1]);
    expect([...made.bytes]).toEqual([...RED, 255, ...GREEN, 255]);
  });

  it("draws a line where enough of a pixel is ink, and else the colour beside it, not a mud of both", () => {
    expect(pixelOf([20, 15, 10], 10, RED, PRINT)).toEqual([...INK, 255]);
    expect(pixelOf([20, 15, 10], 4, RED, PRINT)).toEqual([...RED, 255]);
  });

  it("leaves out a print's paper and whatever is see-through, but keeps pale colours where there is no paper to leave out", () => {
    const paper: Colour = [240, 236, 226];
    expect(pixelOf(paper, 16, paper, PRINT)[3]).toBe(0);
    expect(pixelOf(RED, 16, RED, PRINT, 60)[3]).toBe(0);
    expect(pixelOf(paper, 16, paper, { colours: [[220, 203, 164], RED] })).toEqual([220, 203, 164, 255]);
  });
});
