import { describe, expect, it } from "vitest";
import { paletteOf } from "../../../admin/editor/palette.ts";

/** Pixels as a canvas gives them: four numbers each, red, green, blue and opacity. */
const pixels = (...colours: readonly (readonly [number, number, number, number?])[]) => colours.flatMap(([red, green, blue, opacity = 255]) => [red, green, blue, opacity]);
const RED = [255, 0, 0] as const;
const BLUE = [0, 0, 255] as const;

describe("a picture's colours", () => {
  it("are the colours it is mostly made of, the commonest first", () => {
    expect(paletteOf(pixels(RED, RED, RED, BLUE), 2)).toEqual(["#ff0000", "#0000ff"]);
  });

  it("are fewer where the picture has fewer, and none for no picture", () => {
    expect(paletteOf(pixels(RED, RED, BLUE), 8)).toHaveLength(2);
    expect(paletteOf(pixels(RED, RED), 8)).toEqual(["#ff0000"]);
    expect(paletteOf([], 8)).toEqual([]);
  });

  it("merge near colours before far ones, and leave out see-through pixels", () => {
    const shades = paletteOf(pixels([250, 0, 0], [240, 0, 0], BLUE, [0, 255, 0, 0]), 2);
    expect(shades).toEqual(["#f50000", "#0000ff"]);
  });

  it("are never more than asked for", () => {
    const rainbow = pixels(...Array.from({ length: 50 }, (_unused, index) => [index * 5, 255 - index * 5, (index * 37) % 256] as const));
    expect(paletteOf(rainbow, 8)).toHaveLength(8);
  });
});
