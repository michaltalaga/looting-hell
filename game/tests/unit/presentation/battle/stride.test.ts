import { describe, expect, it } from "vitest";
import { Strides, strideIn, walkRow } from "../../../../src/presentation/battle/babylon/stride";

/** Another clip's five rows, then a round of ten steps, its last row the first again. */
const WALK = { start: 5, end: 15, rate: 30 };
const ROUND = WALK.end - WALK.start;
/** How far a foot on the ground is pushed back from one row to the next, in metres. */
const PUSH = 0.1;

type Placed = (step: number) => { readonly height: number; readonly ahead: number };

/** A joint in every row, placed by the step of the round it is at. */
function joint(placed: Placed): Float32Array {
  return new Float32Array(Array.from({ length: WALK.end + 1 }, (_, row) => placed((row + ROUND - WALK.start) % ROUND)).flatMap(({ height, ahead }) => [0, height, ahead]));
}

/** On the ground for the first half of the round, swung forward through the air in the other. */
const foot = (later: number, ground = 0): Float32Array => joint((step) => {
  const at = (step + later) % ROUND;
  return at <= ROUND / 2 ? { height: ground, ahead: -at * PUSH } : { height: ground + 0.2, ahead: (at - ROUND) * PUSH };
});
const HIPS = joint(() => ({ height: 0.9, ahead: 0 }));
const HAND = joint((step) => ({ height: 0.8, ahead: 0.5 * Math.sin(step) }));

describe("a stride", () => {
  it("is as far as the feet push the ground back in a round, whatever else swings", () => {
    expect(strideIn([HIPS, HAND, foot(0), foot(ROUND / 2)], WALK)).toBeCloseTo(ROUND * PUSH);
  });

  it("is none for a body that goes on no feet", () => {
    expect(strideIn([HIPS], WALK)).toBeNull();
    // It swings its hands, or its jaws, high over the ground.
    expect(strideIn([HIPS, HAND], WALK)).toBeNull();
    expect(strideIn([], WALK)).toBeNull();
  });

  it("is none for feet that push nothing back", () => {
    const backward = joint((step) => ({ height: 0, ahead: step * PUSH }));
    expect(strideIn([backward], WALK)).toBeNull();
  });
});

describe("the row of a walk", () => {
  const stride = 2;

  it("goes with the ground covered, round after round", () => {
    expect(walkRow(0, stride, WALK, 0)).toBe(WALK.start);
    expect(walkRow(stride / 2, stride, WALK, 0)).toBe(WALK.start + ROUND / 2);
    expect(walkRow(3.5 * stride, stride, WALK, 0)).toBe(WALK.start + ROUND / 2);
  });

  it("starts where the body set off, and never leaves the walk", () => {
    expect(walkRow(0, stride, WALK, 0.5)).toBe(WALK.start + ROUND / 2);
    for (let walked = 0; walked < 3 * stride; walked += 0.07) {
      const row = walkRow(walked, stride, WALK, 0.9);
      expect(row).toBeGreaterThanOrEqual(WALK.start);
      expect(row).toBeLessThan(WALK.end);
    }
  });
});

describe("the strides of a crowd", () => {
  it("are measured on each body, one that goes on no feet taken to go as its walk was made", () => {
    const strides = new Strides();
    const walker = { joints: [HIPS, foot(0), foot(ROUND / 2)] };
    expect(strides.of(walker, WALK)).toBeCloseTo(ROUND * PUSH);
    expect(strides.of({ joints: [HIPS] }, { ...WALK })).toBeGreaterThan(0);
  });

  it("are measured once for each clip", () => {
    const strides = new Strides();
    const first = strides.of({ joints: [HIPS, foot(0), foot(ROUND / 2)] }, WALK);
    expect(strides.of({ joints: [] }, WALK)).toBe(first);
  });
});
