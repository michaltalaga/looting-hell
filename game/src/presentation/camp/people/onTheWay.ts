import type { HeldModel } from "../../figures/heldModel";
import { boxOf } from "../../space/box";
import { Matrix } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { SetIn } from "../onFoot/home/relicWindow";
import { besideOf } from "../road/ground";
import { placeMatrix, scaleFor, SUNK } from "../road/thing";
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
  const aside = Vector3.Lerp(from, to, share).subtract(Vector3.Lerp(from, to, risen));
  return Matrix.DecomposeLerp(inHand, place, risen).multiply(Matrix.Translation(aside.x, 0, aside.z));
}
