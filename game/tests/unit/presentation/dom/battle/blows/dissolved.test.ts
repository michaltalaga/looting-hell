import { expect, it } from "vitest";
import { dissolved } from "../../../../../../src/presentation/dom/battle/blows/dissolved";

const SIDE = 16;
const whole = { width: SIDE, height: SIDE, pixels: new Uint8ClampedArray(SIDE * SIDE * 4).fill(255) };
const leftOf = (seen: number) => {
  const { pixels } = dissolved(whole, seen);
  return Array.from({ length: SIDE * SIDE }, (_, at) => pixels[at * 4 + 3] as number);
};

it("takes pixels away one after another, evenly all over, and leaves none half there", () => {
  const seen = [1, 0.75, 0.5, 0.25, 0].map(leftOf);
  expect(seen.map((left) => left.filter((alpha) => alpha === 255).length / left.length)).toEqual([1, 0.75, 0.5, 0.25, 0]);
  for (const left of seen) expect(left.every((alpha) => alpha === 0 || alpha === 255)).toBe(true);
  // Half of them in each quarter of the picture, and none that was gone before comes back.
  const [, , half, quarter] = seen as [number[], number[], number[], number[]];
  for (const [across, down] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const there = half.filter((alpha, at) => alpha === 255 && Math.floor((at % SIDE) / 8) === across && Math.floor(at / SIDE / 8) === down);
    expect(there).toHaveLength(32);
  }
  expect(quarter.every((alpha, at) => alpha === 0 || half[at] === 255)).toBe(true);
  // What it was made of stays as it was.
  expect(whole.pixels.every((value) => value === 255)).toBe(true);
});
