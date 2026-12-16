import type { Matrix } from "@babylonjs/core";

/** Turns the frames of a fighter's parts into one row of a pose texture: the matrices its meshes are drawn with. */
export interface RowWriter {
  write(frames: readonly Matrix[], out: Float32Array, offset: number): void;
}
