import { Matrix } from "@babylonjs/core";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";

/** How far over stairs lies what would lie right on a floor: over the edges of their steps, in metres. */
const OVER_STEPS = 0.1;

/** The place of something flat that lies on the ground, a floor or stairs at a spot, this high over them: on stairs it leans as they do, over the same ground as if it lay level. */
export function lyingOn(at: Point, rise: Point, lift: number): Matrix {
  const isLevel = rise.x === 0 && rise.z === 0;
  // Read row by row: how much of x, y and z a step along each of its own axes gives.
  return Matrix.FromValues(1, rise.x, 0, 0, 0, 1, 0, 0, 0, rise.z, 1, 0, at.x, heightOf(at) + lift + (isLevel ? 0 : OVER_STEPS), at.z, 1);
}
