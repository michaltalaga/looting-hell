import { Matrix, Vector3 } from "@babylonjs/core";
import type { HeldModel } from "../../../battle/babylon/heldModel";
import { boxOf } from "../../../battle/babylon/onBody/corners";
import type { SetIn } from "../../onFoot/home/relicWindow";
import { besideOf } from "../../road/ground";
import { placeMatrix, scaleFor, SUNK } from "../campModels";
import type { CastMember } from "./cast";

/** A thing made upright, with no root to mirror it as its own copy in a scene has, stands as made once it is mirrored so. */
export const MIRRORED = Matrix.Scaling(-1, 1, 1);

/** Where a thing is on its way from somebody's hands to where it is set up. */
export const onItsWayUp = (inHand: Matrix, setUp: CastMember["setUp"]): Matrix => (setUp && setUp.share > 0 ? Matrix.DecomposeLerp(inHand, MIRRORED.multiply(placeMatrix(setUp)), setUp.share) : inHand);

/** Where a thing is on its way from somebody's hands into its place, as large there as goes in. */
export function onItsWayIn(inHand: Matrix, model: HeldModel, { fits, height, clears, juts, risen, share, ...window }: SetIn): Matrix {
  const { min, max } = boxOf(model.corners);
  // It stands on a floor there, so it doesn't sink into it as things sink into the ground.
  const place = MIRRORED.multiply(placeMatrix({ ...besideOf(window, { x: 0, out: juts, turn: 0 }), height: height + clears + SUNK, scale: scaleFor(fits, max.subtract(min)) }));
  const [from, to] = [inHand, place].map((matrix) => matrix.getTranslation()) as [Vector3, Vector3];
  const { x, z } = Vector3.Lerp(from, to, share);
  return Matrix.DecomposeLerp(inHand, place, risen).setTranslationFromFloats(x, from.y + (to.y - from.y) * risen, z);
}
