import { Matrix, Vector3 } from "@babylonjs/core";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";

/** Ground that gets no higher over the board. */
export const LEVEL: Point = { x: 0, z: 0 };

/**
 * Where somebody or something stands, turned so far about the upright, in radians, into the matrix given, if any. It leans as
 * the ground does under what lies there: `rise` says how much higher that gets with each metre over the board.
 */
export function placementOf(turn: number, at: Point, rise = LEVEL, result = new Matrix()): Matrix {
  Matrix.RotationYToRef(turn, result);
  // Round what lies level on the slope, by as much as it is steep.
  if (rise.x !== 0 || rise.z !== 0) result.multiplyToRef(Matrix.RotationAxis(new Vector3(-rise.z, 0, rise.x).normalize(), Math.atan(Math.hypot(rise.x, rise.z))), result);
  return result.multiplyToRef(Matrix.Translation(at.x, heightOf(at), at.z), result);
}
