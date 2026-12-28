import { describe, expect, it } from "vitest";
import { laidAcross, stoutened } from "../../../../src/presentation/camp/people/laidAcross";
import { Matrix, spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";

/** The corners of a box between two others. */
const box = ([x1, y1, z1]: readonly number[], [x2, y2, z2]: readonly number[]) => [x1!, x2!].flatMap((x) => [y1!, y2!].flatMap((y) => [z1!, z2!].map((z) => new Vector3(x, y, z))));
/** A cleaver held by the origin: a long handle and blade, and a broad edge on one side, thin across. The axes stand for its length, breadth and thickness. */
const cleaver = (order: (length: number, breadth: number, thickness: number) => readonly number[]) => box(order(-0.05, -0.01, -0.005), order(0.3, 0.1, 0.005));
const spanOf = (values: readonly number[]) => Math.max(...values) - Math.min(...values);

describe("a weapon laid across its picture", () => {
  it.each([
    ["upright", cleaver((length, breadth, thickness) => [breadth, length, thickness])],
    ["upside down, its edge the other way", cleaver((length, breadth, thickness) => [-breadth, -length, thickness])],
    ["along the ground, its edge to the front", cleaver((length, breadth, thickness) => [length, thickness, breadth])],
    ["pointing away", cleaver((length, breadth, thickness) => [thickness, breadth, -length])],
  ])("is seen from its broad side, its far end at the upper right and its edge below, however it is modelled: %s", (_, corners) => {
    const turned = laidAcross(corners);
    const seen = corners.map((corner) => spotIn(corner, Matrix.Turned(turned)));
    expect(spanOf(seen.map(({ z }) => z)), "thin to the viewer").toBeCloseTo(0.01);
    const furthest = seen.reduce((far, corner) => (corner.length() > far.length() ? corner : far));
    expect(furthest.x).toBeGreaterThan(0);
    expect(furthest.y).toBeGreaterThan(0);
    expect(furthest.y, "the edge is under the line of the handle").toBeLessThan(furthest.x);
  });
});

describe("a weapon drawn as a small icon", () => {
  const sizeOf = (corners: readonly Vector3[]) => [corners.map(({ x }) => x), corners.map(({ y }) => y), corners.map(({ z }) => z)].map(spanOf);

  it("is as long as it is and stouter where it is slim, but only so much that it is still known", () => {
    const ladle = box([-0.02, -0.1, -0.02], [0.05, 0.25, 0.02]);
    const halberd = box([-0.1, -1, -0.01], [0.1, 1, 0.01]);
    for (const slim of [ladle, halberd]) {
      const larger = stoutened(slim);
      const [before, after] = [slim, slim.map(({ x, y, z }) => new Vector3(x * larger.x, y * larger.y, z * larger.z))].map(sizeOf) as [number[], number[]];
      expect(after[1]).toBeCloseTo(before[1]!);
      expect(after[0]).toBeGreaterThan(before[0]! * 1.5);
      expect(after[0]).toBeLessThanOrEqual(before[0]! * 2);
      expect(after[2]! / before[2]!).toBeCloseTo(after[0]! / before[0]!);
    }
  });

  it("is left as it is where it is broad enough", () => {
    expect(stoutened(box([-0.1, -0.1, -0.05], [0.1, 0.2, 0.05])).asArray()).toEqual([1, 1, 1]);
  });
});
