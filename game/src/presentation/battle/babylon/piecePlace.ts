import type { Matrix } from "@babylonjs/core";
import type { SceneryPiece } from "../../../domain/battle/board";
import { placementOf } from "./placement";

/** Where a piece stands, turned its way: just as the rules have it, so that what looks taken is. */
export function pieceMatrix({ at, turn }: Pick<SceneryPiece, "at" | "turn">): Matrix {
  return placementOf((turn * Math.PI) / 180, at);
}
