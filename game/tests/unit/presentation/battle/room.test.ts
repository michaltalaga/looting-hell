import { describe, expect, it } from "vitest";
import { BAND, between, reachOf, roomAt, roomOf, roomOfFaces, roundRoom, sidesOf, turning } from "../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../src/presentation/battle/room/room";

/** The corners and faces of a box so wide, high and long, its foot's middle at 0. */
function box(wide: number, high: number, long: number) {
  const corners = [0, high].flatMap((y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => [(x! * wide) / 2, y, (z! * long) / 2]));
  const sides = [0, 1, 2, 3].flatMap((at) => [at, (at + 1) % 4, 4 + at, 4 + at, (at + 1) % 4, 4 + ((at + 1) % 4)]);
  return { corners, faces: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, ...sides] };
}
const post = (x: number, z: number): Room => roundRoom(0.1, 2).map((slice) => ({ ...slice, from: { x, z }, to: { x, z } }));

describe("the room something takes", () => {
  it("holds every point of it at each height, and little besides", () => {
    // A cloud as long as it is narrow, turned from the axes, with an arm stretched out high up.
    const points = Array.from({ length: 400 }, (_, index) => {
      const [along, across] = [((index % 20) / 19 - 0.5) * 1.6, (Math.floor(index / 20) / 19 - 0.5) * 0.4];
      return [along * 0.8 - across * 0.6, (index % 7) * 0.06, along * 0.6 + across * 0.8];
    });
    const room = roomOf([...points, [2, 1.4, 0]].flat());
    for (const [x, y, z] of points as [number, number, number][]) {
      const there = room.filter(({ band }) => band === Math.floor(y / BAND));
      expect(between(there, [{ ...there[0]!, from: { x, z }, to: { x, z }, reach: 0 }])).toBeLessThan(1e-6);
    }
    // Beside its narrow side, low down, one is clear of it; the arm is a matter of its own height alone.
    expect(between(room, [{ band: 0, from: { x: 0.36, z: -0.48 }, to: { x: 0.36, z: -0.48 }, reach: 0.2 }])).toBeGreaterThan(0.05);
    expect(room.filter(({ band }) => band === Math.floor(1.4 / BAND))).toHaveLength(1);
  });

  it("is known all the way up a face, though only its corners are told", () => {
    const room = roomOfFaces([box(1.2, 1, 0.8)]);
    expect(room.map(({ band }) => band).toSorted((one, other) => one - other)).toEqual([0, 1, 2, 3, 4]);
    expect(between(room, post(0, 0.6))).toBeGreaterThan(0);
    expect(between(room, post(0, 0.45))).toBeLessThan(0);
    expect(between(room, post(0.65, 0))).toBeLessThan(0);
  });

  it("goes with whoever takes it, ahead of them and to their side", () => {
    const ahead: Room = [{ band: 3, from: { x: 0, z: 0 }, to: { x: 0, z: 1 }, reach: 0.1 }];
    const put = roomAt(ahead, { x: 5, z: 7, heading: Math.PI / 2 });
    expect(put[0]!.to.x).toBeCloseTo(6);
    expect(put[0]!.to.z).toBeCloseTo(7);
    expect(reachOf(ahead)).toBeCloseTo(1.1);
    expect(sidesOf(ahead).get(3)).toBeCloseTo(0.1);
  });

  it("is a disc for whoever turns all the way round, and more of one if they sway", () => {
    const ahead: Room = [{ band: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 1 }, reach: 0.1 }, { band: 0, from: { x: 0.2, z: 0 }, to: { x: 0.2, z: 0 }, reach: 0.1 }];
    expect(turning(ahead)).toEqual([{ band: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, reach: 1.1 }]);
    expect(turning(ahead, 0.2)[0]!.reach).toBeCloseTo(1.3);
  });

  it("isn't in another where one is over the other", () => {
    const [low, high] = [roundRoom(0.5, BAND), roundRoom(0.5, 1).filter(({ band }) => band > 0)];
    expect(between(low, high)).toBe(Infinity);
    expect(between(low, roundRoom(0.5, 1))).toBeCloseTo(-1);
  });
});
