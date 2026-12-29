import { describe, expect, it } from "vitest";
import { brokenSeal } from "../../../../../src/presentation/dom/map/folded/shards";
import { stampedWax } from "../../../../../src/presentation/dom/map/folded/stampedWax";
import type { Picture } from "../../../../../src/presentation/picture";

const SIZE = 42;
const CROSS = [".#.", "#o#", ".#."] as const;
const BAR = ["...", "###", "..."] as const;
const seal = stampedWax(CROSS, SIZE);
const solid = ({ pixels }: Picture) => Array.from({ length: pixels.length / 4 }, (_, at) => at).filter((at) => pixels[at * 4 + 3]);
const brightest = ({ pixels }: Picture) => Math.max(...pixels.filter((_, at) => at % 4 !== 3));

describe("a seal in pixel art", () => {
  it("is as round and as large whatever it is stamped with, and nothing but the stamp differs", () => {
    const other = stampedWax(BAR, SIZE);
    expect(solid(other)).toEqual(solid(seal));
    const differs = solid(seal).filter((at) => [0, 1, 2].some((channel) => seal.pixels[at * 4 + channel] !== other.pixels[at * 4 + channel]));
    expect(differs.length).toBeGreaterThan(0);
    const middle = (SIZE - 1) / 2;
    for (const at of differs) expect(Math.hypot((at % SIZE) - middle, Math.floor(at / SIZE) - middle)).toBeLessThan(5);
  });

  it("is dark all over, with no stamp to be seen, while nobody knows what breaks it", () => {
    const sooty = stampedWax(null, SIZE);
    expect(solid(sooty)).toEqual(solid(seal));
    expect(brightest(sooty)).toBeLessThan(brightest(seal) / 2);
  });
});

describe("a seal that breaks", () => {
  const { shards, cracks } = brokenSeal(seal);

  it("falls into pieces that are the whole of it together, no bit of it in two", () => {
    expect(shards.length).toBeGreaterThan(10);
    const pieces = shards.flatMap(({ picture }) => solid(picture));
    expect(pieces.toSorted((a, b) => a - b)).toEqual(solid(seal));
    for (const { picture } of shards) for (const at of solid(picture)) expect(picture.pixels.subarray(at * 4, at * 4 + 4)).toEqual(seal.pixels.subarray(at * 4, at * 4 + 4));
  });

  it("cracks on the wax alone, from its middle to its rim", () => {
    const wax = new Set(solid(seal));
    for (const { x, y } of cracks) expect(wax.has(y * SIZE + x)).toBe(true);
    const away = cracks.map((crack) => crack.away);
    expect(Math.min(...away)).toBeLessThan(0.3);
    expect(Math.max(...away)).toBeGreaterThan(0.8);
  });
});
