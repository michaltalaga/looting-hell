import { describe, expect, it } from "vitest";
import { MissingBoneError, MissingPartError, rigFor } from "../../../../../src/presentation/battle/babylon/physics/rig.ts";
import type { RagdollProfile } from "../../../../../src/presentation/battle/babylon/physics/ragdollProfile.ts";

/** root → hips → spine → head, and hips → arm → hand → finger. */
const BONES = ["root", "hips", "spine", "head", "arm", "hand", "finger"];
const PARENTS = [-1, 0, 1, 2, 1, 4, 5];
const PROFILE: RagdollProfile = {
  parts: [
    { name: "body", from: "hips", to: "head", radius: 0.1, mass: 10 },
    { name: "arm", from: "arm", to: "hand", radius: 0.05, mass: 2, parent: "body", joint: { kind: "ball", swing: 1, twist: 0.5 } },
  ],
};

describe("rigFor", () => {
  it("ties each part to its bones and its parent part", () => {
    const rig = rigFor(PROFILE, BONES, PARENTS);
    expect(rig.parts.map((part) => [part.fromBone, part.toBone, part.parent])).toEqual([
      [1, 3, -1],
      [4, 5, 0],
    ]);
    expect(rig.parts[1]!.joint).toBe(PROFILE.parts[1]!.joint);
  });

  it("lets every bone ride with the part of its nearest ancestor, and bones above the root part with the root part", () => {
    const rig = rigFor(PROFILE, BONES, PARENTS);
    expect([...rig.owner]).toEqual([0, 0, 0, 0, 1, 1, 1]);
  });

  it("refuses a profile that names a bone the skeleton lacks", () => {
    expect(() => rigFor(PROFILE, BONES.filter((bone) => bone !== "hand"), PARENTS)).toThrow(MissingBoneError);
  });

  it("refuses a part hung from a part the profile doesn't define", () => {
    const orphan: RagdollProfile = { parts: [{ name: "arm", from: "arm", to: "hand", radius: 0.05, mass: 2, parent: "body" }] };
    expect(() => rigFor(orphan, BONES, PARENTS)).toThrow(MissingPartError);
  });
});
