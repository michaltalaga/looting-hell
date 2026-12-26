import { Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { litterPlace } from "../../../../src/presentation/camp/babylon/litter";
import type { LitterShown } from "../../../../src/presentation/camp/babylon/litter";

const LITTER: LitterShown = { front: "f", rear: "r", carries: "c", held: 1, at: { x: 4, z: 6, turn: 0 }, sunk: 0, model: "/stretcher.glb", height: 1 };
/** Both hands of the one in front, who goes toward the viewer, and of the one behind, who is taller. */
const HANDS: Readonly<Record<string, readonly [Vector3, Vector3]>> = {
  f: [new Vector3(3.7, 1.8, 5), new Vector3(4.3, 1.8, 5)],
  r: [new Vector3(3.7, 2, 7), new Vector3(4.3, 2, 7)],
};
const jointOf = (id: string, bone: string) => HANDS[id]?.[bone.endsWith("_r") ? 0 : 1] ?? null;
const middleOf = (litter: LitterShown) => litterPlace(litter, jointOf)?.getTranslation() ?? null;

describe("where a stretcher is", () => {
  it("is between the hands that hold it, its poles from the ones to the others", () => {
    const place = litterPlace(LITTER, jointOf)!;
    expect(place.getTranslation()).toMatchObject({ x: expect.closeTo(4) as number, z: expect.closeTo(6, 1) as number });
    // Its head end is the front bearer's, and lower here.
    const [head, foot] = [-1, 1].map((end) => Vector3.TransformCoordinates(new Vector3(0, 0, end), place)).toSorted((one, other) => one.z - other.z) as [Vector3, Vector3];
    expect(foot.y - head.y).toBeCloseTo(0.2, 1);
  });

  it("is on the ground once they let go of it, and goes down into a grave from there", () => {
    expect(middleOf({ ...LITTER, held: 0 })).toMatchObject({ x: 4, y: 1, z: 6 });
    expect(middleOf({ ...LITTER, held: 0, sunk: 0.5 })).toMatchObject({ x: 4, y: 0.5, z: 6 });
    const [held, halfway] = [middleOf(LITTER)!, middleOf({ ...LITTER, held: 0.5 })!];
    expect(halfway.y).toBeGreaterThan(1);
    expect(halfway.y).toBeLessThan(held.y);
  });

  it("isn't known before its bearers are drawn", () => {
    expect(litterPlace({ ...LITTER, rear: "nobody" }, jointOf)).toBeNull();
    expect(litterPlace({ ...LITTER, rear: "nobody", held: 0 }, jointOf)).not.toBeNull();
  });
});
