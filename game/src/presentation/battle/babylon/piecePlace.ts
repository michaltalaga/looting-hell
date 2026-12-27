import { Matrix } from "@babylonjs/core";
import type { SceneryPiece } from "../../../domain/battle/board";
import { heightOf } from "../../../domain/battle/point";

/** Where a piece stands, turned its way: just as the rules have it, so that what looks taken is. */
export function pieceMatrix({ at, turn }: Pick<SceneryPiece, "at" | "turn">): Matrix {
  return Matrix.RotationY((turn * Math.PI) / 180).multiply(Matrix.Translation(at.x, heightOf(at), at.z));
}
