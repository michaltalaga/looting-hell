import { describe, expect, it } from "vitest";
import { bedAt, somebodyAt, theStream, thingOf } from "../../../../../src/presentation/camp/onFoot/inTheWay";
import { besideBed, SIDES } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import { distanceTo, wayRound } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { besideOf } from "../../../../../src/presentation/camp/road/ground";
import type { GroundPoint } from "../../../../../src/presentation/camp/road/ground";
import { BRIDGE, inStream, STREAM } from "../../../../../src/presentation/camp/road/roadPlan";

/** Every few centimetres of a way. */
const along = (from: GroundPoint, way: readonly GroundPoint[]): readonly GroundPoint[] =>
  way.flatMap((to, index) => {
    const before = way[index - 1] ?? from;
    return Array.from({ length: 200 }, (_, step) => ({ x: before.x + ((to.x - before.x) * step) / 200, z: before.z + ((to.z - before.z) * step) / 200 }));
  });

describe("what stands in the way in the camp", () => {
  it("is a thing's whole length and width, however it is turned, and no more than a step round it", () => {
    for (const turn of [0, 30, 90, 200]) {
      const placed = (x: number, out: number) => besideOf({ x: 4, z: 7, turn }, { x, out, turn: 0 });
      const [table] = thingOf([placed(-1, -0.4), placed(1, -0.4), placed(-1, 0.4), placed(1, 0.4)], { turn });
      for (const [x, z] of [[0, 0], [0.99, 0.39], [-0.99, -0.39], [0, 0.5]] as const) expect(distanceTo(table!, placed(x, z)), `${turn}: ${x}, ${z}`).toBeLessThan(table!.clear);
      for (const [x, z] of [[1.8, 0], [0, 1.2], [1.5, 1]] as const) expect(distanceTo(table!, placed(x, z)), `${turn}: ${x}, ${z}`).toBeGreaterThan(table!.clear);
    }
  });

  it("is nothing where a thing has no shape yet", () => {
    expect(thingOf([], { turn: 0 })).toEqual([]);
  });

  it("leaves room beside a bed for whoever gets in or out", () => {
    const bed = { x: 0, z: 0, turn: 45 };
    const { clear } = bedAt(bed);
    for (const side of SIDES) expect(distanceTo(bedAt(bed), besideBed(bed, side))).toBeGreaterThan(clear * 0.8);
    expect(distanceTo(somebodyAt({ x: 1, z: 1 }), { x: 1, z: 1 })).toBe(0);
  });

  it("lets nobody over the stream but by the bridge, between its walls", () => {
    for (const x of [-25, -8, 0, 9, 28]) {
      const [from, to] = [{ x, z: STREAM.z - 9 }, { x: -x / 2, z: STREAM.z + 9 }];
      const wet = along(from, wayRound(from, to, theStream())).filter((place) => inStream(place) > 0.5);
      expect(wet.length).toBeGreaterThan(0);
      for (const place of wet) expect(Math.abs(place.x)).toBeLessThan(BRIDGE.half - BRIDGE.wall);
    }
  });
});
