import { Matrix } from "@babylonjs/core";
import type { SceneryPiece } from "../../../domain/battle/board";

/** Where a piece stands, turned its way: just as the rules have it, so that what looks taken is. */
export function pieceMatrix({ at, turn }: SceneryPiece): Matrix {
  return Matrix.RotationY((turn * Math.PI) / 180).multiply(Matrix.Translation(at.x, 0, at.z));
}
