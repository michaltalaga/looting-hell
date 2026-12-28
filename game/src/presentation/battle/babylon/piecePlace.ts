import type { Matrix } from "@babylonjs/core";
import type { PieceShown } from "../../../application/view/battle/boardPicture";
import { placementOf } from "./placement";

/** Where a piece stands, turned its way: just as the rules have it, so that what looks taken is. */
export function pieceMatrix({ at, turn }: Pick<PieceShown, "at" | "turn">): Matrix {
  return placementOf((turn * Math.PI) / 180, at);
}
