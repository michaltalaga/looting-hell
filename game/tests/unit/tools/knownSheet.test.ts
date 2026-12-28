import { describe, expect, it } from "vitest";
import type { Picture } from "../../../src/presentation/picture";
import { knownSheet } from "../../../tools/hellMap/knownSheet.ts";

const [WIDE, HIGH] = [60, 40];
const PAINT = [120, 60, 20];
const BARE = [220, 190, 140];

const picture = (colourAt: (x: number, y: number) => readonly number[]): Picture => ({
  width: WIDE,
  height: HIGH,
  pixels: Uint8ClampedArray.from(Array.from({ length: WIDE * HIGH }, (_, at) => colourAt(at % WIDE, Math.floor(at / WIDE))).flat()),
});
/** Something painted from the top to the foot, and the parchment under it, see-through at the left where the map shows its own. */
const map = picture(() => [...PAINT, 255]);
const bare = picture((x) => [...BARE, x < 5 ? 0 : 255]);
/** An edge that falls from left to right and ends before both sides. */
const RIM = [{ x: 15, y: 10 }, { x: 45, y: 20 }] as const;
const known = knownSheet(map, bare, RIM);
const at = (x: number, y: number) => [...known.pixels.subarray((y * WIDE + x) * 4, (y * WIDE + x) * 4 + 3)];
const isDark = (colour: readonly number[]) => colour.every((value, index) => value < (PAINT[index] as number));

describe("a map as far as one of its levels", () => {
  it("is drawn down to the level's edge, slanted as that is, and is bare under it", () => {
    expect([at(16, 8), at(44, 18)]).toEqual([PAINT, PAINT]);
    expect([at(16, 18), at(44, 28), at(30, 39)]).toEqual([BARE, BARE, BARE]);
  });

  it("is closed off along that edge by a line of ink, that goes no further than it", () => {
    const hasInk = (x: number) => Array.from({ length: HIGH }, (_, y) => at(x, y)).some(isDark);
    expect([16, 30, 44].map(hasInk)).toEqual([true, true, true]);
    expect([10, 50].map(hasInk)).toEqual([false, false]);
  });

  it("goes over into the bare parchment without a step beside the edge's ends", () => {
    const steps = Array.from({ length: HIGH - 1 }, (_, y) => Math.abs((at(50 + 9, y + 1)[0] as number) - (at(50 + 9, y)[0] as number)));
    expect(Math.max(...steps)).toBeLessThan((BARE[0]! - PAINT[0]!) / 5);
    expect(at(59, 39)).toEqual(BARE);
  });

  it("keeps the map's own parchment where that was never drawn on", () => {
    expect(at(2, 39)).toEqual(PAINT);
  });
});
