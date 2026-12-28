import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import { Matrix } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";

/** Ground that gets no higher over the board. */
export const LEVEL: Point = { x: 0, z: 0 };

/**
 * Where somebody or something stands, turned so far about the upright, in radians. It leans as
 * the ground does under what lies there: `rise` says how much higher that gets with each metre over the board.
 */
export function placementOf(turn: number, at: Point, rise = LEVEL): Matrix {
  const turned = Matrix.RotationY(turn);
  // Round what lies level on the slope, by as much as it is steep.
  const leaning = rise.x === 0 && rise.z === 0 ? turned : turned.multiply(Matrix.RotationAxis(new Vector3(-rise.z, 0, rise.x), Math.atan(Math.hypot(rise.x, rise.z))));
  return leaning.multiply(Matrix.Translation(at.x, heightOf(at), at.z));
}
