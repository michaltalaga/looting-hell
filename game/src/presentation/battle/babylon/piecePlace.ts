import { Matrix } from "@babylonjs/core";
import type { SceneryPiece } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import { fraction } from "./shapeBuilder";

/** Props of these kinds look round from above, so each is spun its own way, unless it has a front: only how it looks, not where it stands. */
const SPUN_KINDS = new Set(["tree", "rock"]);

/** Where a piece stands, turned its way; round-looking props also spun their own way. */
export function pieceMatrix(piece: SceneryPiece, prop: PropDefinition): Matrix {
  const spin = SPUN_KINDS.has(prop.kind) && !prop.hasFront ? fraction(Math.round(piece.at.x * 100) * 31 + Math.round(piece.at.z * 100)) * Math.PI * 2 : 0;
  return Matrix.RotationY((piece.turn * Math.PI) / 2 + spin).multiply(Matrix.Translation(piece.at.x, 0, piece.at.z));
}
