import { Matrix, Vector3 } from "@babylonjs/core";
import type { Missile } from "../../../../domain/model/missile";

/** What has just left a weapon: where from, and the way it goes, level, as a step of 1. */
export interface Loosed {
  readonly missile: Missile;
  readonly from: Vector3;
  readonly way: Vector3;
}

/** How near to a weapon's foremost point its mouth's other points are, in metres. */
const MOUTH = 0.02;

/** Where a weapon's shot leaves it: the middle of what is furthest that way of it. `placed` puts its corners in the world. */
export function mouthOf(weapons: readonly { readonly corners: readonly Vector3[]; readonly placed: Matrix }[], way: Vector3): Vector3 | null {
  const points = weapons.flatMap(({ corners, placed }) => corners.map((corner) => Vector3.TransformCoordinates(corner, placed)));
  const ahead = points.map((point) => Vector3.Dot(point, way));
  const furthest = ahead.reduce((most, each) => Math.max(most, each), -Infinity);
  const mouth = points.filter((_, index) => (ahead[index] as number) > furthest - MOUTH);
  if (mouth.length === 0) return null;
  return mouth.reduce((sum, point) => sum.addInPlace(point), Vector3.Zero()).scaleInPlace(1 / mouth.length);
}
