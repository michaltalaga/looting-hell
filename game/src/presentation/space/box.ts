import { Vector3 } from "./vector3";

/** The room something takes, by its two outermost corners. */
export interface Box {
  readonly min: Vector3;
  readonly max: Vector3;
}

/** The room these corners take. */
export function boxOf(corners: readonly Vector3[]): Box {
  let [min, max] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  for (const corner of corners) [min, max] = [Vector3.Minimize(min, corner), Vector3.Maximize(max, corner)];
  return { min, max };
}

/** Points written as three numbers each. */
export function inThrees(numbers: ArrayLike<number>): readonly Vector3[] {
  return Array.from({ length: Math.floor(numbers.length / 3) }, (_, index) => Vector3.FromArray(numbers, index * 3));
}
