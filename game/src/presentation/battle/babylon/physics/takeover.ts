import { Matrix, Vector3 } from "@babylonjs/core";
import type { EffectsBody, EffectsPose } from "./effectsCrowd.ts";
import type { Rig } from "./rig.ts";

const FLOATS_PER_MATRIX = 16;

/**
 * Where a bone's head is in the bind pose, for a fighter standing at the origin.
 * Parts and pieces are laid out from these points.
 */
export function bindHead(body: EffectsBody, bone: number, out: Vector3): Vector3 {
  const at = bone * FLOATS_PER_MATRIX;
  return out.set(body.bindPose[at + 12]!, body.bindPose[at + 13]!, body.bindPose[at + 14]!);
}

/** The vector from a part's start to its far end, in the bind pose: the part's own length and direction. */
export function partSpan(body: EffectsBody, rig: Rig, part: number): Vector3 {
  const spec = rig.parts[part]!;
  return bindHead(body, spec.toBone, new Vector3()).subtractInPlace(bindHead(body, spec.fromBone, new Vector3()));
}

/**
 * How a bone has moved from the bind pose (fighter at the origin) to where the fighter shows it
 * now: a rigid move with no mirror, so a physics body can carry it.
 */
export function boneMotion(pose: EffectsPose, bone: number, out: Matrix): Matrix {
  const body = pose.body;
  const skin = Matrix.FromArray(body.rows, pose.row * body.floatsPerRow + bone * FLOATS_PER_MATRIX);
  return Matrix.Invert(body.meshWorld).multiply(skin).multiply(body.meshWorld).multiplyToRef(pose.placement, out);
}

/**
 * Each part's frame where the fighter is now: placed at its bone's head, turned as the bone has
 * turned since the bind pose. A part's shape and its piece's vertices are laid out in this frame.
 */
export function partFrames(pose: EffectsPose, rig: Rig): Matrix[] {
  const head = new Vector3();
  return rig.parts.map((part) => {
    bindHead(pose.body, part.fromBone, head);
    return Matrix.Translation(head.x, head.y, head.z).multiply(boneMotion(pose, part.fromBone, new Matrix()));
  });
}
