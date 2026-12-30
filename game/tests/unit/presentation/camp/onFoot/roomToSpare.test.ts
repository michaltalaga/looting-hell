import { describe, expect, it } from "vitest";
import { RoomToSpare, SQUARE } from "../../../../../src/presentation/camp/onFoot/roomToSpare";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/roomToSpare";

const WALL: Obstacle = { from: { x: -1, z: 0 }, to: { x: 1, z: 0 }, clear: 0.5 };
const POST: Obstacle = { from: { x: 3, z: 0 }, to: { x: 3, z: 0 }, clear: 0.3 };

describe("how much room there is to spare round what stands about", () => {
  const ground = new RoomToSpare([{ x: 0, z: 4 }, { x: 0, z: -4 }], [WALL, POST]);

  it("is how much further off somebody is than they must be, and less than none where they are in something", () => {
    expect(ground.at(0, 0.8)).toBeCloseTo(0.3, 1);
    expect(ground.at(1.7, 0)).toBeCloseTo(0.2, 1);
    expect(ground.at(3, -0.6)).toBeCloseTo(0.3, 1);
    expect(ground.at(0.5, 0.1)).toBeCloseTo(-0.4, 1);
  });

  it("is the same wherever there is plenty", () => {
    expect(ground.at(0, 3)).toBe(ground.at(-1, -3.5));
    expect(ground.at(0, 3)).toBeGreaterThan(0.5);
  });

  it("is known in squares, on past the last thing on either side", () => {
    for (const place of [{ x: 0, z: 4 }, { x: -1.9, z: 0.2 }, { x: 3.9, z: -1 }]) {
      const middle = ground.middleOf(ground.squareOf(place));
      expect(Math.max(Math.abs(middle.x - place.x), Math.abs(middle.z - place.z))).toBeLessThanOrEqual(SQUARE / 2 + 1e-6);
      expect(ground.in(ground.squareOf(place))).toBeCloseTo(ground.at(middle.x, middle.z), 3);
    }
  });

  it("is known no further off than asked, and the same there", () => {
    const places = [{ x: 0, z: 1.2 }, { x: 0.4, z: 1.4 }];
    const far = Array.from({ length: 5 }, (_, nth): Obstacle => ({ from: { x: 40 + nth, z: 9 }, to: { x: 40 + nth, z: 30 }, clear: 0.4 }));
    const near = new RoomToSpare(places, [WALL, POST, ...far], 1.5);
    expect(near.columns * near.rows).toBeLessThan(1000);
    for (const { x, z } of [...places, { x: 1.7, z: 0.3 }, { x: -1, z: 0 }]) expect(near.at(x, z)).toBeCloseTo(ground.at(x, z), 1);
  });

  it("isn't changed by what hardly stands out of something else", () => {
    const inside: Obstacle = { from: { x: 0, z: 0.1 }, to: { x: 0, z: 0.1 }, clear: 0.2 };
    expect(new RoomToSpare([{ x: 0, z: 4 }], [WALL, inside]).at(0, 0.8)).toBeCloseTo(new RoomToSpare([{ x: 0, z: 4 }], [WALL]).at(0, 0.8));
  });

  it("is none between two things for what lies from one to the other, its ends in both", () => {
    const [front, rear] = [2, 0].map((z) => ({ from: { x: 0, z }, to: { x: 0, z }, clear: 0.6 })) as [Obstacle, Obstacle];
    const stretcher: Obstacle = { from: rear.from, to: front.to, clear: 0.5 };
    expect(new RoomToSpare([], [front, rear, stretcher]).at(0, 1)).toBeLessThan(-0.4);
  });
});
