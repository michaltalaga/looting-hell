import { describe, expect, it } from "vitest";
import { BAND, between, nearTo, reachOf, roomAt, roomOf, roomOfFaces, roundRoom, sidesOf, turning } from "../../../../src/presentation/battle/room/room";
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

  it("begins where a slope is too high to step over, though its faces come down to the ground", () => {
    // A bank a metre long that rises half a metre, ahead of a wall.
    const bank = { corners: [-1, 0, 0, 1, 0, 0, 1, 0.5, 1, -1, 0.5, 1], faces: [0, 1, 2, 0, 2, 3] };
    const over = roomOfFaces([bank], Infinity, 0.12);
    expect(between(roomOfFaces([bank]), post(0, -0.02))).toBeLessThan(0);
    expect(between(over, post(0, 0.02))).toBeGreaterThan(0);
    expect(between(over, post(0, 0.35))).toBeLessThan(0);
    expect(roomOfFaces([bank], Infinity, 0.6)).toEqual([]);
  });

  it("leaves what is hollow open where each piece of it takes room of its own", () => {
    // A hut with no front: two walls and a back, each of two faces however long it is.
    const wall = (x: number, z: number, wide: number, long: number) => {
      const { corners, faces } = box(wide, 2, long);
      return { corners: corners.map((at, index) => at + [x, 0, z][index % 3]!), faces };
    };
    const hut = [wall(-1.5, 0, 0.1, 3), wall(1.5, 0, 0.1, 3), wall(0, 1.5, 3, 0.1)];
    expect(between(roomOfFaces(hut), post(0, 0))).toBeLessThan(0);
    const open = roomOfFaces(hut, 0.5);
    for (const [x, z] of [[0, 0], [0, -3], [0.9, 0.9]] as const) expect(between(open, post(x, z)), `${x}, ${z}`).toBeGreaterThan(0.2);
    for (const [x, z] of [[1.5, 0.3], [-1.5, -1.2], [0.4, 1.5]] as const) expect(between(open, post(x, z)), `${x}, ${z}`).toBeLessThan(0);
  });

  it("is told apart by how near it is to a spot, slice by slice", () => {
    const [near, far] = [post(1, 0), post(9, 0)];
    const long: Room = [{ band: 0, from: { x: 8, z: 2 }, to: { x: 12, z: 2 }, reach: 0.5 }, { band: 1, from: { x: 0, z: 2 }, to: { x: 12, z: 2 }, reach: 0.5 }];
    expect(nearTo([near, far, long], { x: 0, z: 0 }, 1.6)).toEqual([...near, long[1]]);
    expect(nearTo([near, far, long], { x: 0, z: 0 }, 20)).toEqual([...near, ...far, ...long]);
    expect(nearTo([near, far, long], { x: 0, z: -3 }, 1)).toEqual([]);
  });

  it("is told apart as well where it is as large as the gate of Hell", () => {
    const large: Room = Array.from({ length: 400 }, (_, index) => ({ band: index % 3, from: { x: (index % 20) - 10, z: index / 20 - 10 }, to: { x: (index % 20) - 10 + (index % 7), z: index / 20 - 10 }, reach: 0.1 + (index % 5) / 10 }));
    for (const spot of [{ x: 0, z: 0 }, { x: -9.7, z: 4.2 }, { x: 14, z: -3 }]) {
      const near = nearTo([large], spot, 1);
      expect(new Set(near)).toEqual(new Set(large.filter((slice) => between([slice], [{ band: slice.band, from: spot, to: spot, reach: 1 }]) < 0)));
      expect(near.length).toBeGreaterThan(0);
    }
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
