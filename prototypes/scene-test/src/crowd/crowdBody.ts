import type { Matrix, Mesh } from "@babylonjs/core";
import type { FighterPose } from "../fighterView";

/** One fighter's animation state, owned by a body model. */
export interface PoseAnimator {
  setPose(pose: FighterPose): void;
  advance(dt: number): void;
}

/**
 * How fighter bodies are drawn and animated. The crowd renderer owns everything
 * around the body (bases, weapons, selection, culling) and asks the body model
 * to draw each visible fighter, once per frame, between beginFrame and endFrame.
 */
export interface CrowdBody<A extends PoseAnimator> {
  /** Shown to the player when this is a reduced fallback, otherwise null. */
  readonly notice: string | null;
  /** Meshes that cast moving shadows. */
  readonly casters: readonly Mesh[];
  /** `phase` (0..1) staggers loops so a crowd doesn't move in step. */
  createAnimator(pose: FighterPose, phase: number): A;
  beginFrame(): void;
  /** `placement` is where the feet stand: heading and position on top of the base. */
  addBody(team: number, placement: Matrix, animator: A): void;
  /** World transform of the weapon grip in the fighter's right hand. */
  gripMatrix(placement: Matrix, animator: A, out: Matrix): void;
  endFrame(): void;
}
