import { describe, expect, it } from "vitest";
import { drawnPart, printed, standsFree } from "../../../tools/missionPictures/print.ts";
import type { Picture } from "../../../tools/missionPictures/print.ts";

const [WIDTH, HEIGHT] = [120, 80];
type Rgb = readonly [number, number, number];
const PAPER: Rgb = [244, 241, 234];
const INK: Rgb = [20, 16, 12];
const RED: Rgb = [200, 70, 45];

/** A sheet of paper with patches of colour on it. */
function drawing(...patches: readonly { readonly left: number; readonly top: number; readonly width: number; readonly height: number; readonly colour: Rgb }[]): Picture {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let at = 0; at < WIDTH * HEIGHT; at += 1) {
    const [x, y] = [at % WIDTH, Math.floor(at / WIDTH)];
    const patch = patches.findLast(({ left, top, width, height }) => x >= left && x < left + width && y >= top && y < top + height);
    pixels.set([...(patch?.colour ?? PAPER), 255], at * 4);
  }
  return { width: WIDTH, height: HEIGHT, pixels };
}
const colourAt = ({ width, pixels }: Picture, x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)];
const contrast = (colour: readonly number[]) => Math.max(...colour) - Math.min(...colour);

const FREE = { left: 30, top: 20, width: 40, height: 30 };

describe("a mission's drawing made into a print", () => {
  it("clears the paper to white, with its dust, keeps the ink and thins the colours", () => {
    const print = printed(drawing({ ...FREE, colour: RED }, { left: 40, top: 25, width: 10, height: 10, colour: INK }, { left: 100, top: 10, width: 1, height: 1, colour: INK }));
    expect(colourAt(print, 2, 2)).toEqual([255, 255, 255]);
    expect(colourAt(print, 100, 10)).toEqual([255, 255, 255]);
    expect(colourAt(print, 45, 30)).toEqual([...INK]);
    const thinned = colourAt(print, 32, 22);
    expect(contrast(thinned)).toBeLessThan(contrast(RED));
    expect(contrast(thinned)).toBeGreaterThan(contrast(RED) / 2);
    expect(drawnPart(print)).toEqual(FREE);
  });

  it("tells a drawing that stands free from one that runs off its paper on any side, or isn't there", () => {
    expect(standsFree(printed(drawing({ ...FREE, colour: RED })))).toBe(true);
    for (const patch of [{ ...FREE, left: 0 }, { ...FREE, top: 0 }, { ...FREE, left: WIDTH - 40 }, { ...FREE, top: HEIGHT - 30 }]) expect(standsFree(printed(drawing({ ...patch, colour: RED })))).toBe(false);
    expect(standsFree(printed(drawing()))).toBe(false);
  });
});
