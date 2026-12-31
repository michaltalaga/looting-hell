import { describe, expect, it } from "vitest";
import { keepPicturesReadable } from "../../../../src/infrastructure/recording/readablePictures";

/** A canvas that writes down how it was asked to be drawn on. */
function setUp() {
  const asked: unknown[] = [];
  const canvas = {
    getContext(this: unknown, kind: string, settings?: object) {
      asked.push([kind, settings]);
      return this;
    },
  };
  keepPicturesReadable(canvas);
  return { canvas: canvas as { getContext(kind: string, settings?: object): unknown }, asked };
}

describe("a page whose pictures are to be read once they are shown", () => {
  it("has the graphics card keep each, with all else as it was asked for", () => {
    const { canvas, asked } = setUp();
    expect(canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: false })).toBe(canvas);
    canvas.getContext("webgl");
    expect(asked).toEqual([["webgl2", { antialias: false, preserveDrawingBuffer: true }], ["webgl", { preserveDrawingBuffer: true }]]);
  });

  it("leaves pictures drawn by hand alone, which stay readable anyway", () => {
    const { canvas, asked } = setUp();
    canvas.getContext("2d", { alpha: false });
    expect(asked).toEqual([["2d", { alpha: false }]]);
  });
});
