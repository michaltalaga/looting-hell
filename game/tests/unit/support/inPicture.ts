import type { Point } from "../../../src/domain/battle/point";
import type { Sight } from "../../../src/presentation/battle/boardSight";
import { distanceFor, FIELD_OF_VIEW } from "../../../src/presentation/battle/boardSight";

/** Where a spot of the ground falls in a picture of this shape, from -1 at its left and bottom edges to 1 at the others. */
export function inPicture({ aim, yaw, pitch, metresHigh }: Sight, at: Point, aspect: number): { readonly x: number; readonly y: number } {
  const [east, north] = [at.x - aim.x, at.z - aim.z];
  const [right, ahead] = [east * Math.cos(yaw) - north * Math.sin(yaw), east * Math.sin(yaw) + north * Math.cos(yaw)];
  const half = Math.tan(FIELD_OF_VIEW / 2) * (distanceFor(metresHigh) + ahead * Math.cos(pitch));
  return { x: right / half / aspect, y: (ahead * Math.sin(pitch)) / half };
}

export function shows(sight: Sight, at: Point, aspect: number): boolean {
  const { x, y } = inPicture(sight, at, aspect);
  return Math.abs(x) < 1 && Math.abs(y) < 1;
}
