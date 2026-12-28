import { Vector3 } from "@babylonjs/core";

/** The room something takes, by its two outermost corners. */
export interface Box {
  readonly min: Vector3;
  readonly max: Vector3;
}

export function boxOf(corners: readonly Vector3[]): Box {
  const [min, max] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  for (const corner of corners) {
    min.minimizeInPlace(corner);
    max.maximizeInPlace(corner);
  }
  return { min, max };
}

export function inThrees(numbers: readonly number[]): readonly Vector3[] {
  return Array.from({ length: Math.floor(numbers.length / 3) }, (_, index) => Vector3.FromArray(numbers, index * 3));
}
