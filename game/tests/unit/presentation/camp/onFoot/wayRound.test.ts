import { describe, expect, it } from "vitest";
import { apart, distanceTo, wayRound } from "../../../../../src/presentation/camp/onFoot/wayRound";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";

const CLEAR = 0.5;
const FROM = { x: 0, z: 0 };
const TO = { x: 0, z: 4 };
/** Somebody lying across the way. */
const BODY: Obstacle = { from: { x: -1, z: 2 }, to: { x: 0.6, z: 2 }, clear: CLEAR };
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

  it("squeezes through where there is no way with the room one leaves, and still goes through nothing", () => {
    // Boxed in on every side but for a gap a little too narrow, away from where they are bound.
    const wall = (from: { x: number; z: number }, to: { x: number; z: number }): Obstacle => ({ from, to, clear: CLEAR });
    const box = [wall({ x: -1, z: 1 }, { x: 1, z: 1 }), wall({ x: -1, z: 1 }, { x: -1, z: -1 }), wall({ x: 1, z: 1 }, { x: 1, z: -1 }), wall({ x: -1, z: -1 }, { x: 0.15, z: -1 })];
    const way = wayRound(FROM, TO, box);
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)).toEqual(TO);
    for (const side of box) expect(nearest(way, side)).toBeGreaterThan(CLEAR / 2);
  });

  it("is straight where there is no way at all", () => {
    const ring = Array.from({ length: 24 }, (_, index) => standing(2 * Math.cos((index / 12) * Math.PI), 2 * Math.sin((index / 12) * Math.PI)));
    expect(wayRound(FROM, TO, ring)).toEqual([TO]);
  });
});
