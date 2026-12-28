import { describe, expect, it } from "vitest";
import { FieldCamera } from "../../../../src/presentation/gate/babylon/fieldCamera";
import type { Box } from "../../../../src/presentation/gate/picture";
import { boxOf, outOfBalance, overlap } from "../../../../src/presentation/gate/picture";
import { lookOf, seenBy } from "../../../../src/presentation/space/eye";
import { Vector3 } from "../../../../src/presentation/space/vector3";

const WIDE = 1600;
const HIGH = 900;
const FOOT = { x: 1, z: 20 };
const FRAMING = { away: 8, raised: 0.31, over: 0.08, aside: -0.06 };

describe("where something is seen", () => {
  it("is where the viewer before the gate has it", () => {
    const viewer = new FieldCamera();
    viewer.look(() => new Vector3(FOOT.x, 0, FOOT.z), () => FRAMING);
    viewer.update(0, WIDE / HIGH, true);
    const seen = (x: number, y: number, z: number) => seenBy(lookOf(viewer.eye), WIDE, HIGH)({ x, y, z })!;
    const box = boxOf({ at: { x: 3, z: 22 }, tall: 1.8, wide: 1 }, FOOT, FRAMING, { wide: WIDE, high: HIGH, halfUp: viewer.halfUp });
    const [foot, head] = [seen(3, 0, 22), seen(3, 1.8, 22)];
    expect((box.left + box.right) / 2).toBeCloseTo(foot.x, 0);
    expect(box.bottom).toBeCloseTo(foot.y, 0);
    expect(box.top).toBeCloseTo(head.y, 0);
    expect(box.right - box.left).toBeCloseTo((foot.y - head.y) / 1.8, -1);
  });
});

describe("a picture's balance", () => {
  const box = (left: number, wide: number): Box => ({ left, right: left + wide, top: 0, bottom: 100 });

  it("is kept by as much weight on one side as on the other", () => {
    expect(outOfBalance([{ box: box(700, 200), matters: 1 }], [{ box: box(0, 100), matters: 1 }, { box: box(1500, 100), matters: 1 }], WIDE)).toBeCloseTo(0);
    expect(outOfBalance([], [{ box: box(0, 100), matters: 1 }], WIDE)).toBe(0);
  });

  it("asks what is movable to the other side of what weighs on one, the less the more it matters", () => {
    const [light, heavy] = [1, 6].map((matters) => outOfBalance([{ box: box(700, 200), matters }], [{ box: box(0, 100), matters: 1 }], WIDE)) as [number, number];
    expect(heavy).toBeGreaterThan(0);
    expect(light).toBeCloseTo(heavy * 6);
  });
});

describe("two parts of a picture", () => {
  it("lie over each other where they share a point, not where they only touch", () => {
    const one: Box = { left: 0, right: 10, top: 0, bottom: 10 };
    expect(overlap(one, { left: 9, right: 20, top: 9, bottom: 20 })).toBe(true);
    expect(overlap(one, { left: 10, right: 20, top: 0, bottom: 10 })).toBe(false);
    expect(overlap(one, { left: 0, right: 10, top: 11, bottom: 20 })).toBe(false);
  });
});
