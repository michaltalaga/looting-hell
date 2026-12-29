import type { HouseShown } from "../../../application/view/battle/boardPicture";
import type { Footprint } from "../../../domain/battle/footprint";
import { distanceTo, seenFrom } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import type { LatticeCell } from "./cellLattice";
import type { Cover } from "./groundCover";

/** What the floors of houses are covered with, laid along the house's own sides. */
export const FLOOR_COVER: Cover = "planks";

/** The floors that the ground is drawn with: those of the houses here whose models have none of their own. */
export function floorsDrawnFor(houses: readonly HouseShown[]): readonly Footprint[] {
  return houses.map(({ floor }) => floor).filter(({ outline }) => !outline);
}

/** The floor that a cell with these corners may lie on, wholly or in part. */
export function floorUnder(floors: readonly Footprint[], { at }: LatticeCell, corners: readonly Point[]): Footprint | null {
  const reach = Math.max(...corners.map(({ x, z }) => Math.hypot(x, z)));
  return floors.find((floor) => distanceTo(floor, at) < reach) ?? null;
}

/** A patch of ground cut along a floor's sides: what of it lies on the floor, which may be nothing, and the pieces of the rest. */
export interface CutPatch {
  readonly on: readonly Point[];
  readonly beside: readonly (readonly Point[])[];
}

/** Cuts a patch with no dents in it along the sides of a floor. */
export function cutAlong(floor: Footprint, patch: readonly Point[]): CutPatch {
  const beside: (readonly Point[])[] = [];
  let on = patch;
  // How far a spot is beyond each of the floor's sides.
  const sides = [1, -1].flatMap((way) => [
    (spot: Point) => way * seenFrom(floor, spot).x - floor.width / 2,
    (spot: Point) => way * seenFrom(floor, spot).z - floor.depth / 2,
  ]);
  for (const beyond of sides) {
    const past = keptOf(on, beyond);
    if (past.length > 0) beside.push(past);
    on = keptOf(on, (spot) => -beyond(spot));
  }
  return { on, beside };
}

/** What is left of a patch with no dents in it once these holes are cut out of it. */
export function clearOf(holes: readonly Footprint[], patch: readonly Point[]): readonly (readonly Point[])[] {
  return holes.reduce<readonly (readonly Point[])[]>((pieces, hole) => pieces.flatMap((piece) => cutAlong(hole, piece).beside), [patch]);
}

/** The part of a patch where this is more than 0: its corners there, and where its sides cross over. */
function keptOf(patch: readonly Point[], amount: (spot: Point) => number): readonly Point[] {
  if (!patch.some((corner) => amount(corner) > 0)) return [];
  return patch.flatMap((corner, index) => {
    const next = patch[(index + 1) % patch.length] as Point;
    const [here, there] = [amount(corner), amount(next)];
    const crossing = here * there < 0 ? [between(corner, next, here / (here - there))] : [];
    return here >= 0 ? [corner, ...crossing] : crossing;
  });
}

const between = (from: Point, to: Point, share: number): Point => ({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share });
