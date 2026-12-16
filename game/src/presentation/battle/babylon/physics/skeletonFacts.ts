import { Matrix } from "@babylonjs/core";
import type { Skeleton } from "@babylonjs/core";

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

/** Each bone's world matrix in the bind pose, for a fighter standing at the origin, by bone index. */
export function bindPoseOf(skeleton: Skeleton, meshWorld: Matrix): Float32Array {
  const out = new Float32Array(skeleton.bones.length * FLOATS_PER_MATRIX);
  for (const bone of skeleton.bones) Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).multiply(meshWorld).copyToArray(out, bone.getIndex() * FLOATS_PER_MATRIX);
  return out;
}
