import { Matrix } from "@babylonjs/core";
import type { FighterPose } from "./effectsCrowd.ts";
import type { Rig } from "./rig.ts";
import type { RowWriter } from "./rowWriter.ts";

const FLOATS_PER_MATRIX = 16;

/**
 * Turns a ragdoll's body positions into a row of skin matrices, the same kind of row the crowd
 * bakes, so the same shader draws the ragdoll. Each bone keeps where it sat on its part when the
 * fighter was hit and follows that part from then on.
 */
export class RagdollPose implements RowWriter {
  private readonly owner: Int32Array;
  private readonly boneCount: number;
  /** Per bone: its skin matrix at the hit, taken back into its part's frame at the hit. */
  private readonly fromPart: Float32Array;
  private readonly spare: Float32Array;
  private readonly meshWorldInverse: Matrix;
  private readonly perPart: Matrix[];
  private readonly scratch = new Matrix();

  /** `framesAtHit`: each part's frame where the fighter stood when hit (`partFrames`). */
  constructor(pose: FighterPose, rig: Rig, framesAtHit: readonly Matrix[]) {
    const body = pose.body;
    this.owner = rig.owner;
    this.boneCount = body.boneNames.length;
    this.meshWorldInverse = Matrix.Invert(body.meshWorld);
    this.perPart = rig.parts.map(() => new Matrix());
    const start = pose.row * body.floatsPerRow;
    const shown = body.meshWorld.multiply(pose.placement);
    const backToPart = framesAtHit.map((frame) => shown.multiply(Matrix.Invert(frame)));
    this.fromPart = new Float32Array(this.boneCount * FLOATS_PER_MATRIX);
    for (let bone = 0; bone < this.boneCount; bone++) {
      Matrix.FromArrayToRef(body.rows, start + bone * FLOATS_PER_MATRIX, this.scratch);
      this.scratch.multiplyToArray(backToPart[this.owner[bone]!]!, this.fromPart, bone * FLOATS_PER_MATRIX);
    }
    this.spare = body.rows.slice(start + this.boneCount * FLOATS_PER_MATRIX, start + body.floatsPerRow);
  }

  /** Writes the row for the parts' frames now into `out` at `offset`. */
  write(frames: readonly Matrix[], out: Float32Array, offset: number): void {
    for (const [part, frame] of frames.entries()) frame.multiplyToRef(this.meshWorldInverse, this.perPart[part]!);
    for (let bone = 0; bone < this.boneCount; bone++) {
      Matrix.FromArrayToRef(this.fromPart, bone * FLOATS_PER_MATRIX, this.scratch);
      this.scratch.multiplyToArray(this.perPart[this.owner[bone]!]!, out, offset + bone * FLOATS_PER_MATRIX);
    }
    out.set(this.spare, offset + this.boneCount * FLOATS_PER_MATRIX);
  }
}
