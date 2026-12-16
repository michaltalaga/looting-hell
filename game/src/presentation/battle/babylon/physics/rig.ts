import type { RagdollJoint, RagdollPart, RagdollProfile } from "./ragdollProfile.ts";

/** A ragdoll part tied to a skeleton's bones. */
export interface RigPart {
  readonly spec: RagdollPart;
  readonly fromBone: number;
  readonly toBone: number;
  /** Index of the parent part, or -1 for the root part. */
  readonly parent: number;
  readonly joint: RagdollJoint | undefined;
}

/** A ragdoll profile matched to one skeleton: its parts and which part each bone rides with. */
export interface Rig {
  readonly parts: readonly RigPart[];
  /** For each bone, the index of the part that carries it. */
  readonly owner: Int32Array;
}

/** A skeleton bone the profile names but the body doesn't have. */
export class MissingBoneError extends Error {}

/** A parent part the profile names but doesn't define. */
export class MissingPartError extends Error {}

/** Matches a profile to a skeleton. Bones above the root part (a skeleton's own root) ride with the root part. */
export function rigFor(profile: RagdollProfile, boneNames: readonly string[], boneParents: readonly number[]): Rig {
  const boneIndex = (name: string): number => {
    const index = boneNames.indexOf(name);
    if (index < 0) throw new MissingBoneError(`The skeleton has no bone ${name}`);
    return index;
  };
  const names = profile.parts.map((part) => part.name);
  const partIndex = (name: string | undefined): number => {
    if (name === undefined) return -1;
    const index = names.indexOf(name);
    if (index < 0) throw new MissingPartError(`The ragdoll has no part ${name}`);
    return index;
  };
  const parts = profile.parts.map((spec) => ({
    spec,
    fromBone: boneIndex(spec.from),
    toBone: boneIndex(spec.to),
    parent: partIndex(spec.parent),
    joint: spec.joint,
  }));
  const partOfBone = new Map(parts.map((part, index) => [part.fromBone, index]));
  const owner = new Int32Array(boneNames.length);
  for (let bone = 0; bone < boneNames.length; bone++) owner[bone] = carrierOf(bone, boneParents, partOfBone);
  return { parts, owner };
}

function carrierOf(bone: number, boneParents: readonly number[], partOfBone: ReadonlyMap<number, number>): number {
  for (let at = bone; at >= 0; at = boneParents[at]!) {
    const part = partOfBone.get(at);
    if (part !== undefined) return part;
  }
  return 0;
}
