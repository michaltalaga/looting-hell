import { Matrix, Vector3 } from "@babylonjs/core";
import { beforeAll, describe, expect, it } from "vitest";
import type { BakedModel } from "../../../../../src/presentation/battle/babylon/physics/bench/bakeBody.ts";
import type { FighterPose } from "../../../../../src/presentation/battle/babylon/physics/effectsCrowd.ts";
import { HUMANOID_RAGDOLL } from "../../../../../src/presentation/battle/babylon/physics/humanoidRagdoll.ts";
import { PiecePose } from "../../../../../src/presentation/battle/babylon/physics/piecePose.ts";
import { RagdollPose } from "../../../../../src/presentation/battle/babylon/physics/ragdollPose.ts";
import { rigFor } from "../../../../../src/presentation/battle/babylon/physics/rig.ts";
import type { Rig } from "../../../../../src/presentation/battle/babylon/physics/rig.ts";
import { bindHead, partFrames } from "../../../../../src/presentation/battle/babylon/physics/takeover.ts";
import { bakedModel, physicsScene } from "./physicsWorld.ts";

const FLOATS = 16;
const CLOSE = 1e-3;

let model: BakedModel;
let rig: Rig;
let pose: FighterPose;

/** Where the crowd draws a point of the body's bind pose (given in world space at the origin) for this pose. */
function crowdShows(point: Vector3, bone: number): Vector3 {
  const body = pose.body;
  const meshPoint = Vector3.TransformCoordinates(point, Matrix.Invert(body.meshWorld));
  const skin = Matrix.FromArray(body.rows, pose.row * body.floatsPerRow + bone * FLOATS);
  return Vector3.TransformCoordinates(meshPoint, skin.multiply(body.meshWorld).multiply(pose.placement));
}

function expectSameMatrix(actual: ArrayLike<number>, expected: ArrayLike<number>): void {
  for (let at = 0; at < FLOATS; at++) expect(Math.abs((actual[at] ?? 0) - (expected[at] ?? 0))).toBeLessThan(CLOSE);
}

beforeAll(async () => {
  model = await bakedModel(await physicsScene());
  rig = rigFor(HUMANOID_RAGDOLL, model.body.boneNames, model.body.boneParents);
  const walk = model.clips.get("walk")!;
  pose = { body: model.body, placement: Matrix.RotationY(2.1).multiply(Matrix.Translation(3, 0, -4)), row: walk.start + 7, wears: [] };
}, 60_000);

describe("a baked body", () => {
  it("keeps every clip in its own rows, one after another", () => {
    const clips = [...model.clips.values()];
    expect([...model.clips.keys()]).toEqual(expect.arrayContaining(["idle", "walk", "attack", "death"]));
    for (const [index, clip] of clips.entries()) expect(clip.start).toBe(index === 0 ? 0 : clips[index - 1]!.end + 1);
    expect(model.body.rows.length).toBe((clips.at(-1)!.end + 1) * model.body.floatsPerRow);
    expect(model.body.floatsPerRow).toBe((model.body.boneNames.length + 1) * FLOATS);
  });

  it("knows each bone's parent and where it stands in the bind pose", () => {
    const { boneNames, boneParents } = model.body;
    expect(boneNames[boneParents[boneNames.indexOf("spine_01")]!]).toBe("pelvis");
    const pelvis = bindHead(model.body, boneNames.indexOf("pelvis"), new Vector3());
    const head = bindHead(model.body, boneNames.indexOf("head"), new Vector3());
    expect(pelvis.y).toBeGreaterThan(0.8);
    expect(head.y).toBeGreaterThan(pelvis.y + 0.5);
  });
});

describe("taking a fighter over from the crowd", () => {
  it("puts each part's frame at its bone's head, where the crowd shows it", () => {
    for (const [part, frame] of partFrames(pose, rig).entries()) {
      const from = rig.parts[part]!.fromBone;
      const expected = crowdShows(bindHead(model.body, from, new Vector3()), from);
      expect(frame.getTranslation().subtract(expected).length()).toBeLessThan(CLOSE);
    }
  });

  it("draws a ragdoll, at the moment it is hit, exactly as the crowd drew the fighter", () => {
    const body = model.body;
    const row = new Float32Array(body.floatsPerRow);
    new RagdollPose(pose, rig, partFrames(pose, rig)).write(partFrames(pose, rig), row, 0);
    const placed = body.meshWorld.multiply(pose.placement).multiply(Matrix.Invert(body.meshWorld));
    for (let bone = 0; bone < body.boneNames.length; bone++) {
      const crowd = Matrix.FromArray(body.rows, pose.row * body.floatsPerRow + bone * FLOATS).multiply(placed);
      expectSameMatrix(row.subarray(bone * FLOATS), crowd.asArray());
    }
  });

  it("starts each piece where the crowd showed its part", () => {
    const body = model.body;
    const pieces = new PiecePose(body, rig);
    const row = new Float32Array(pieces.floatsPerRow);
    pieces.write(partFrames(pose, rig), row, 0);
    for (const [part, spec] of rig.parts.entries()) {
      const head = bindHead(body, spec.toBone, new Vector3());
      const meshPoint = Vector3.TransformCoordinates(head, Matrix.Invert(body.meshWorld));
      const drawn = Vector3.TransformCoordinates(meshPoint, Matrix.FromArray(row, part * FLOATS).multiply(body.meshWorld));
      const shown = crowdShows(head, spec.fromBone);
      expect(drawn.subtract(shown).length(), spec.spec.name).toBeLessThan(0.05);
    }
  });
});
