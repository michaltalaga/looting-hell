import type { HeldModel } from "../../figures/heldModel";
import { Matrix } from "../../space/matrix";

/** So much of a thing either side of its middle is between the jaws that carry it, in metres. */
const BITE = 0.05;
const known = new WeakMap<Pick<HeldModel, "corners">, Matrix>();

/** Moves a thing from where it stands on the ground to where jaws have hold of it: right through its middle. */
export function bitten(model: Pick<HeldModel, "corners">): Matrix {
  const found = known.get(model) ?? Matrix.Translation(0, -middleOf(model), 0);
  known.set(model, found);
  return found;
}

function middleOf({ corners }: Pick<HeldModel, "corners">): number {
  const heights = corners.filter(({ x }) => Math.abs(x) <= BITE).map(({ y }) => y);
  return heights.length > 0 ? (Math.min(...heights) + Math.max(...heights)) / 2 : 0;
}
