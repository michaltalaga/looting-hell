import { describe, expect, it } from "vitest";
import { pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { sketchOf } from "../../../../admin/lootingHell/uiKit/sketch.ts";
import { ARROW, CROSSHAIR, HAND, SEAL, SHEET } from "./support.ts";

describe("a component's plain sketch", () => {
  const isLine = (picture: ReturnType<typeof sketchOf>, x: number, y: number) => pixelAt(picture, x, y)[0] === 0;
  /** Where the lines begin along the picture's middle row. */
  const linesAcross = (picture: ReturnType<typeof sketchOf>) => Array.from({ length: picture.width }, (_, x) => x).filter((x) => isLine(picture, x, picture.height / 2) && (x === 0 || !isLine(picture, x - 1, picture.height / 2)));

  it("draws a sheet's outline and, inside it, the middle its corners leave free", () => {
    const sketch = sketchOf(SHEET, SHEET.width * 8, SHEET.height * 8);
    const [outline, middle, ...rest] = linesAcross(sketch);
    expect(outline).toBe(0);
    expect(middle).toBe(SHEET.cornerWidth * 8);
    expect(rest).toHaveLength(2);
    expect(isLine(sketch, sketch.width / 2, SHEET.cornerHeight * 8)).toBe(true);
    expect(isLine(sketch, sketch.width / 2, sketch.height / 2)).toBe(false);
  });

  it("draws a round piece's outline and rim, the ground around it plain", () => {
    const sketch = sketchOf(SEAL, 200, 200);
    expect(isLine(sketch, 0, 0)).toBe(false);
    expect(linesAcross(sketch)).toHaveLength(4);
    expect(isLine(sketch, 100, 100)).toBe(false);
  });

  it("draws an arrow's outline alone, its point in the upper left corner", () => {
    const sketch = sketchOf(ARROW, 200, 200);
    expect(isLine(sketch, 0, 3)).toBe(true);
    expect(isLine(sketch, 199, 3)).toBe(false);
    expect(linesAcross(sketch)).toEqual([0, expect.any(Number)]);
    expect(isLine(sketch, 40, 100)).toBe(false);
  });

  it("draws a hand's four fingers apart, and nothing in its palm", () => {
    const sketch = sketchOf(HAND, 400, 400);
    const across = (y: number) => Array.from({ length: 400 }, (_, x) => x).filter((x) => isLine(sketch, x, y) && !isLine(sketch, x - 1, y));
    expect(across(120)).toHaveLength(8);
    expect(across(300)).toHaveLength(2);
  });

  it("draws a crosshair as a ring with nothing in its middle, its bars standing out of it", () => {
    const sketch = sketchOf(CROSSHAIR, 400, 400);
    // Each bar's two ends.
    expect(linesAcross(sketch)).toHaveLength(4);
    expect(linesAcross(sketch)[0]).toBe(0);
    for (const at of [160, 200, 240]) expect(isLine(sketch, at, at)).toBe(false);
  });
});
