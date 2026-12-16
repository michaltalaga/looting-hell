import { Matrix } from "@babylonjs/core";
import type { AbstractMesh, Skeleton } from "@babylonjs/core";

const FLOATS_PER_MATRIX = 16;

/** Bone names in the order of the skin matrices: by each bone's index, not its place in the list. */
export function boneNamesOf(skeleton: Skeleton): string[] {
  const names: string[] = [];
  for (const bone of skeleton.bones) names[bone.getIndex()] = bone.name;
  return names;
}

/** Each bone's parent's index, or -1 for a root, by bone index. */
export function boneParentsOf(skeleton: Skeleton): number[] {
  const parents: number[] = [];
  for (const bone of skeleton.bones) parents[bone.getIndex()] = bone.getParent()?.getIndex() ?? -1;
  return parents;
}

/**
 * Each bone's world matrix in the bind pose, for a fighter standing at the origin, worked out from
 * the skeleton in any pose: call it right after the skeleton is prepared for a frame, with the skin
 * matrices it gave `mesh`.
 */
export function bindPoseOf(skeleton: Skeleton, mesh: AbstractMesh, skin: Float32Array): Float32Array {
  const meshWorld = mesh.computeWorldMatrix(true);
  const meshWorldInverse = Matrix.Invert(meshWorld);
  const out = new Float32Array(skeleton.bones.length * FLOATS_PER_MATRIX);
  const skinInverse = new Matrix();
  for (const bone of skeleton.bones) {
    const index = bone.getIndex();
    const world = bone.getTransformNode()?.computeWorldMatrix(true) ?? bone.getAbsoluteMatrix().multiply(meshWorld);
    Matrix.FromArray(skin, index * FLOATS_PER_MATRIX).invertToRef(skinInverse);
    world.multiply(meshWorldInverse).multiply(skinInverse).multiply(meshWorld).copyToArray(out, index * FLOATS_PER_MATRIX);
  }
  return out;
}
