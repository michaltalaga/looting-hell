import { describe, expect, it } from "vitest";
import { SPLASH_REACH, splashOutline, trickleOutline } from "../../../../../../src/presentation/dom/battle/blows/bloodShapes";
import { flyingDrops } from "../../../../../../src/presentation/dom/battle/blows/flyingDrops";

/** Where the lines of an outline begin and end, but for its rounded ends. */
const cornersOf = (outline: string) => [...outline.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[A-Z]|$)/gu)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
const far = ({ x, y }: { readonly x: number; readonly y: number }) => Math.hypot(x, y) / SPLASH_REACH;
const KEYS = Array.from({ length: 12 }, (_, index) => index + 1);

describe("a splash's outline", () => {
  it("is the same for the same key and another for each other", () => {
    const thrown = { toward: 0, tongues: 9 };
    expect(splashOutline(4, thrown)).toBe(splashOutline(4, thrown));
    expect(new Set(KEYS.map((key) => splashOutline(key, thrown))).size).toBe(KEYS.length);
  });

  it("reaches further the way it was thrown", () => {
    const reach = (toward: number) =>
      KEYS.reduce((sum, key) => {
        const corners = cornersOf(splashOutline(key, { toward, tongues: 9 }));
        return sum + Math.max(...corners.map(({ x }) => x)) + Math.min(...corners.map(({ x }) => x));
      }, 0);
    expect(reach(0)).toBeGreaterThan(0);
    expect(reach(Math.PI)).toBeLessThan(0);
  });

  it("has a closed blot and tongues, no drop of them further out than there is room for", () => {
    for (const key of KEYS) {
      const outline = splashOutline(key, { toward: -0.4, tongues: 9 });
      expect(outline.match(/M/gu)).toHaveLength(outline.match(/Z/gu)?.length ?? 0);
      expect(Math.max(...cornersOf(outline).map(far))).toBeLessThan(2.5);
    }
  });
});

it("a trickle runs as far down as told", () => {
  const lowest = (length: number) => Math.max(...cornersOf(trickleOutline(length, 5)).map(({ y }) => y));
  expect(lowest(40)).toBe(40);
  expect(lowest(10)).toBe(10);
});

describe("drops off a blow", () => {
  const middle = (seconds: number, of: "x" | "y") => flyingDrops(200, seconds).reduce((sum, drop) => sum + drop[of], 0) / flyingDrops(200, seconds).length;

  it("fly up and away from the striker, then fall", () => {
    expect(middle(0, "x")).toBe(0);
    expect(middle(0.3, "x")).toBeGreaterThan(middle(0.1, "x"));
    expect(middle(0.1, "y")).toBeLessThan(0);
    expect(middle(0.6, "y")).toBeGreaterThan(middle(0.1, "y"));
  });

  it("are gone one after another", () => {
    const left = [0, 0.5, 1].map((seconds) => flyingDrops(200, seconds).length);
    expect(left[0]).toBe(200);
    expect(left[1]).toBeGreaterThan(0);
    expect(left[1]).toBeLessThan(200);
    expect(left[2]).toBe(0);
  });
});
