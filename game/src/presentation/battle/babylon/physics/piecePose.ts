import { Matrix, Vector3 } from "@babylonjs/core";
import type { EffectsBody } from "./effectsCrowd.ts";
import type { Rig } from "./rig.ts";
import type { RowWriter } from "./rowWriter.ts";
import { bindHead } from "./takeover.ts";

const FLOATS_PER_MATRIX = 16;

/**
 * Turns the frames of a fighter's flying pieces into one row of the pieces' pose texture: per part,
 * the matrix that carries the part's triangles, laid out as in the bind pose, to where its piece is now.
 */
export class PiecePose implements RowWriter {
  /** Per part: from the body's mesh space into the part's own frame in the bind pose. */
  private readonly intoPart: Matrix[];
  private readonly meshWorldInverse: Matrix;
  private readonly scratch = new Matrix();

  constructor(body: EffectsBody, rig: Rig) {
    this.meshWorldInverse = Matrix.Invert(body.meshWorld);
    const head = new Vector3();
    this.intoPart = rig.parts.map((part) => {
      bindHead(body, part.fromBone, head);
      return body.meshWorld.multiply(Matrix.Translation(-head.x, -head.y, -head.z));
    });
  }

  get floatsPerRow(): number {
    return this.intoPart.length * FLOATS_PER_MATRIX;
  }

  write(frames: readonly Matrix[], out: Float32Array, offset: number): void {
    for (const [part, frame] of frames.entries()) {
      this.intoPart[part]!.multiplyToRef(frame, this.scratch);
      this.scratch.multiplyToArray(this.meshWorldInverse, out, offset + part * FLOATS_PER_MATRIX);
    }
  }
}
