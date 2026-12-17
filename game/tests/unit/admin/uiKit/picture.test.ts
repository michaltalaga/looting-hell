import { describe, expect, it } from "vitest";
import { averageColour, blankPicture, colourOf, contrast, drawn, hexOf, luminance, mix, pixelAt, resized } from "../../../../admin/lootingHell/uiKit/picture.ts";

describe("pictures in memory", () => {
  it("are filled with a colour, transparent by default", () => {
    expect(pixelAt(blankPicture(2, 2), 1, 1)).toEqual([0, 0, 0, 0]);
    expect(pixelAt(blankPicture(2, 2, [1, 2, 3, 4]), 0, 1)).toEqual([1, 2, 3, 4]);
  });

  it("scale by blending the nearest pixels, keeping a flat colour flat", () => {
    const halves = drawn(2, 1, (x) => (x === 0 ? [0, 0, 0, 255] : [200, 200, 200, 255]));
    const wide = resized(halves, 8, 2);
    expect([wide.width, wide.height]).toEqual([8, 2]);
    expect(pixelAt(wide, 0, 0)[0]).toBe(0);
    expect(pixelAt(wide, 7, 1)[0]).toBe(200);
    expect(pixelAt(wide, 4, 0)[0]).toBeGreaterThan(0);
    expect(pixelAt(wide, 4, 0)[0]).toBeLessThan(200);
    expect(pixelAt(resized(blankPicture(5, 5, [9, 9, 9, 255]), 2, 3), 1, 2)).toEqual([9, 9, 9, 255]);
  });

  it("mix colours and measure their contrast as WCAG does", () => {
    expect(mix([0, 0, 0, 0], [100, 200, 50, 255], 0.5)).toEqual([50, 100, 25, 127.5]);
    expect(contrast([0, 0, 0, 255], [255, 255, 255, 255])).toBeCloseTo(21);
    expect(contrast([90, 90, 90, 255], [90, 90, 90, 255])).toBe(1);
    expect(luminance([255, 255, 255, 255])).toBeCloseTo(1);
    expect(luminance([10, 10, 10, 255])).toBeLessThan(luminance([128, 0, 0, 255]));
  });

  it("read and write colours as #rrggbb, refusing anything else", () => {
    expect(colourOf("#FF8000")).toEqual([255, 128, 0, 255]);
    expect(hexOf([255, 128.4, -3, 255])).toBe("#ff8000");
    expect(() => colourOf("red")).toThrow();
  });

  it("average the visible pixels of a box, or none when all are clear", () => {
    const picture = drawn(2, 2, (x, y) => (y === 0 ? [x === 0 ? 0 : 100, 0, 0, 255] : [255, 255, 255, 0]));
    expect(averageColour(picture, { x: 0, y: 0, width: 2, height: 2 })).toEqual([50, 0, 0, 255]);
    expect(averageColour(picture, { x: 0, y: 1, width: 2, height: 1 })).toBeNull();
  });
});

describe("pictures cut and framed", () => {
  it("crop to a box and frame in a margin of the ground's colour", async () => {
    const { cropped, framedIn } = await import("../../../../admin/lootingHell/uiKit/picture.ts");
    const picture = drawn(4, 4, (x, y) => [x, y, 0, 255]);
    const part = cropped(picture, { x: 1, y: 2, width: 2, height: 2 });
    expect([part.width, part.height]).toEqual([2, 2]);
    expect(pixelAt(part, 1, 1)).toEqual([2, 3, 0, 255]);
    const framed = framedIn(part, 3, [9, 9, 9, 255]);
    expect([framed.width, framed.height]).toEqual([8, 8]);
    expect(pixelAt(framed, 0, 7)).toEqual([9, 9, 9, 255]);
    expect(pixelAt(framed, 3, 3)).toEqual([1, 2, 0, 255]);
  });

  it("go to L*a*b* and back unchanged", async () => {
    const { colourOfLab, labOf } = await import("../../../../admin/lootingHell/uiKit/picture.ts");
    for (const colour of [[0, 0, 0, 255], [255, 255, 255, 255], [200, 60, 30, 255], [20, 120, 220, 255], [3, 2, 1, 255]] as const) {
      const back = colourOfLab(labOf(colour));
      for (const channel of [0, 1, 2]) expect(back[channel]).toBeCloseTo(colour[channel], 0);
    }
    expect(labOf([255, 255, 255, 255])[0]).toBeCloseTo(100, 0);
  });
});
