import { describe, expect, it } from "vitest";
import { headroomOver } from "../../../../src/presentation/camp/road/headroom";
import type { TallThing } from "../../../../src/presentation/camp/road/headroom";

/** A tower and a hut beside it, both at the road. */
const TOWER: TallThing = { room: [{ from: { x: 10, z: 20 }, to: { x: 10, z: 20 }, clear: 2 }], top: 12 };
const HUT: TallThing = { room: [{ from: { x: 14, z: 20 }, to: { x: 14, z: 20 }, clear: 2 }], top: 4 };

describe("passing over what stands in the camp", () => {
  it("is over the top of whatever is under the viewer, the taller where two are", () => {
    expect(headroomOver([TOWER, HUT], { x: 10, z: 21 })).toBeGreaterThan(12);
    expect(headroomOver([TOWER], { x: 10, z: 20 })).toBe(headroomOver([HUT, TOWER], { x: 10, z: 20 }));
  });

  it("rises on the way there and asks for nothing further off, or where nothing stands", () => {
    const heights = [8, 7, 6, 5, 4, 3, 2].map((off) => headroomOver([TOWER], { x: 10, z: 20 - off }));
    expect(heights).toEqual([...heights].sort((one, other) => one - other));
    expect(heights[0]).toBe(0);
    expect(headroomOver([], { x: 10, z: 20 })).toBe(0);
  });
});
