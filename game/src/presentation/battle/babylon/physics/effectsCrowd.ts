import type { Matrix, Mesh } from "@babylonjs/core";

/**
 * A body model as the crowd bakes it: what a ragdoll or flying pieces need to take a fighter over
 * from its baked animation.
 */
export interface EffectsBody {
  readonly id: string;
  /** The meshes the crowd draws for this body, one per part (skin, shirt, boots…), sharing one skeleton. */
  readonly parts: readonly Mesh[];
  /** Bone names, by bone index: the order of the matrices in each baked row. */
  readonly boneNames: readonly string[];
  /** Each bone's parent bone index, or -1 for a root. */
  readonly boneParents: readonly number[];
  /** The baked skin matrices, row after row: `floatsPerRow` floats each, 16 per bone plus one spare matrix. */
  readonly rows: Float32Array;
  readonly floatsPerRow: number;
  /** Each bone's world matrix in the bind pose, for a fighter standing at the origin: 16 floats per bone. */
  readonly bindPose: Float32Array;
  /** The part meshes' own world matrix, which holds the glTF handedness flip. */
  readonly meshWorld: Matrix;
}

/** One part a fighter wears, with its tint. */
export interface WornPart {
  /** Index into `EffectsBody.parts`. */
  readonly part: number;
  /** Red, green, blue and alpha, each 0 to 1. */
  readonly color: readonly [number, number, number, number];
}

/** Where a fighter stands and what the crowd shows of it this frame. */
export interface EffectsPose {
  readonly body: EffectsBody;
  /** Turns the baked pose into the fighter's place on the board: a turn and a move, never a mirror. */
  readonly placement: Matrix;
  /** The baked row the shader shows now. */
  readonly row: number;
  readonly wears: readonly WornPart[];
}

/** What the battle effects need from the crowd that draws living fighters. */
export interface EffectsCrowd {
  /** The fighter's pose this frame, or undefined for a fighter the crowd doesn't draw. */
  poseOf(fighterId: string): EffectsPose | undefined;
  /** Stops drawing the fighter: the effects draw it from now on. */
  hide(fighterId: string): void;
}
