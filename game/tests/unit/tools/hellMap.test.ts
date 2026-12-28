import { describe, expect, it } from "vitest";
import type { Picture } from "../../../src/presentation/picture";
import { BLACK_TABLE, cutOut, PALE_TABLE } from "../../../tools/hellMap/cutOut.ts";

/** What a drawn map may look like: `.` the pale table it lies on, `#` parchment, `o` something pale painted on it. */
const DRAWING = [
  ".......",
  "..###..",
  ".#####.",
  ".##o##.",
  ".#####.",
  ".##.##.",
  ".......",
] as const;
const COLOURS: Readonly<Record<string, readonly number[]>> = { ".": [250, 248, 244], "#": [190, 160, 110], o: [250, 248, 244] };

const drawn: Picture = { width: DRAWING[0].length, height: DRAWING.length, pixels: Uint8ClampedArray.from(Array.from(DRAWING.join("")).flatMap((sign) => [...(COLOURS[sign] ?? []), 255])) };
const seen = ({ width, height, pixels }: Picture) => Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => (pixels[(y * width + x) * 4 + 3] ? "x" : " ")).join(""));

describe("a map cut out of its drawing", () => {
  it("loses the table it lies on, up to its torn edge, and keeps what is pale within it", () => {
    expect(seen(cutOut(drawn, PALE_TABLE))).toEqual([
      "       ",
      "  xxx  ",
      " xxxxx ",
      " xxxxx ",
      " xxxxx ",
      " xx xx ",
      "       ",
    ]);
  });

  it("keeps the colours of all that is left", () => {
    const { pixels } = cutOut(drawn, PALE_TABLE);
    for (let at = 0; at < pixels.length; at += 4) if (pixels[at + 3]) expect([...pixels.subarray(at, at + 4)]).toEqual([...drawn.pixels.subarray(at, at + 4)]);
  });

  it("is cut out of a black table as well as of a pale one, but only of its own", () => {
    const pixels = drawn.pixels.map((value, at) => (at % 4 === 3 || value < 200 ? value : 12));
    const onBlack = { ...drawn, pixels };
    expect(seen(cutOut(onBlack, BLACK_TABLE))).toEqual(seen(cutOut(drawn, PALE_TABLE)));
    expect(cutOut(onBlack, PALE_TABLE).pixels).toEqual(pixels);
  });
});
