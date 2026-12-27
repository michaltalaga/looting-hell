import { describe, expect, it } from "vitest";
import { apart, distanceTo, waysRound } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";

const CLEAR = 0.5;
const FROM = { x: 0, z: 0 };
const TO = { x: 0, z: 4 };
/** Somebody lying across the way. */
const BODY: Obstacle = { from: { x: -1, z: 2 }, to: { x: 0.6, z: 2 }, clear: CLEAR };
const wayRound = (from: typeof FROM, to: typeof FROM, obstacles: readonly Obstacle[]) => waysRound(from, to, obstacles)(0);
const standing = (x: number, z: number, clear = CLEAR): Obstacle => ({ from: { x, z }, to: { x, z }, clear });

/** How near a way comes to an obstacle, looked at every few centimetres. */
function nearest(way: readonly { readonly x: number; readonly z: number }[], obstacle: Obstacle): number {
  const points = way.flatMap((to, index) => {
    const from = way[index - 1] ?? FROM;
    return Array.from({ length: 101 }, (_, step) => ({ x: from.x + ((to.x - from.x) * step) / 100, z: from.z + ((to.z - from.z) * step) / 100 }));
  });
  return Math.min(...points.map((point) => distanceTo(obstacle, point)));
}
const long = (way: readonly { readonly x: number; readonly z: number }[]) => way.reduce((sum, to, index) => sum + apart(way[index - 1] ?? FROM, to), 0);

describe("the way round what nobody walks through", () => {
  it("is straight where nothing is in the way", () => {
    expect(wayRound(FROM, TO, [])).toEqual([TO]);
    expect(wayRound(FROM, TO, [standing(2, 2)])).toEqual([TO]);
  });

  it("goes past whatever is, on its shorter side, and ends where it should", () => {
    const way = wayRound(FROM, TO, [BODY]);
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)).toEqual(TO);
    expect(nearest(way, BODY)).toBeGreaterThanOrEqual(CLEAR - 0.01);
    expect(way.every(({ x }) => x >= 0)).toBe(true);
    expect(long(way)).toBeLessThan(5);
  });

  it("goes through no gap too narrow", () => {
    const others = [BODY, standing(1.4, 2)];
    const way = wayRound(FROM, TO, others);
    for (const other of others) expect(nearest(way, other)).toBeGreaterThanOrEqual(CLEAR - 0.01);
  });

  it("lets somebody off who stands nearer to a thing than one may come, or is bound there", () => {
    const beside = standing(0.3, 0);
    expect(wayRound(FROM, TO, [beside])).toEqual([TO]);
    expect(wayRound(FROM, TO, [standing(0.2, 4)]).at(-1)).toEqual(TO);
  });

  it("goes through a gap just wide enough, wherever that is, rather than all the way round", () => {
    for (const aside of [0, 0.04, 0.08, 0.12]) {
      const row = [-3, -2, -1, 0, 1, 2, 3].flatMap((nth) => [standing(aside + (nth - 0.5) * 1.1, 2), standing(aside + (nth + 0.5) * 1.1, 2)]);
      expect(long(wayRound(FROM, TO, row)), `${aside} m aside`).toBeLessThan(4.5);
    }
  });

  it("goes round the end of a wall however far off that is", () => {
    for (const ends of [3, 8, 15]) {
      const wall: Obstacle = { from: { x: -60, z: 2 }, to: { x: ends, z: 2 }, clear: CLEAR };
      const way = wayRound(FROM, TO, [wall]);
      expect(nearest(way, wall)).toBeGreaterThanOrEqual(CLEAR - 0.01);
      expect(long(way)).toBeLessThan(2 * Math.hypot(ends + CLEAR, 2) + 2);
    }
  });

  it("squeezes through the one gap in a wall that is endless, and goes round the end of the same wall if it isn't", () => {
    const gate = [standing(12, 2, 0.6), standing(13, 2, 0.6)];
    const wayPast = (isEndless: boolean) => wayRound(FROM, TO, [...gate, { from: { x: -9, z: 2 }, to: { x: 11, z: 2 }, clear: 1.2, isEndless }, { from: { x: 14, z: 2 }, to: { x: 60, z: 2 }, clear: 1.2, isEndless }]);
    const crossesAt = (way: readonly { readonly x: number; readonly z: number }[]) => way.findLast(({ z }) => z < 2)?.x;
    expect(crossesAt(wayPast(true))).toBeGreaterThan(11);
    expect(crossesAt(wayPast(false))).toBeLessThan(-9);
  });

  it("goes through the least where there is no way at all", () => {
    const thin = [2, 3, 4];
    const ring = Array.from({ length: 24 }, (_, index) => standing(3 * Math.cos((index / 12) * Math.PI), 3 * Math.sin((index / 12) * Math.PI), thin.includes(index) ? 0.45 : 0.8));
    const way = wayRound(FROM, TO, ring);
    expect(way.at(-1)).toEqual(TO);
    expect(nearest(way, ring[3] as Obstacle)).toBeLessThan(0.8);
    expect(nearest(way, ring[6] as Obstacle)).toBeGreaterThan(0.79);
  });

  it("keeps further off when asked to", () => {
    expect(nearest(waysRound(FROM, TO, [BODY])(0.3), BODY)).toBeGreaterThanOrEqual(CLEAR + 0.29);
  });
});
