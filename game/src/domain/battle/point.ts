import { within } from "../shares";

/** A spot on the battlefield: across (x) and along (z) the board, in metres from its corner. */
export interface Point {
  readonly x: number;
  readonly z: number;
}

/** A rectangle on the board, from its low corner to its high one. */
export interface Area {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export function contains(area: Area, at: Point): boolean {
  return at.x >= area.x0 && at.x <= area.x1 && at.z >= area.z0 && at.z <= area.z1;
}

/** How many metres a spot is from the straight way between two others where that is nearest to it. */
export function metresFromWay(spot: Point, from: Point, to: Point): number {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const length = x * x + z * z;
  const share = length === 0 ? 0 : within(((spot.x - from.x) * x + (spot.z - from.z) * z) / length);
  const [offX, offZ] = [from.x + share * x - spot.x, from.z + share * z - spot.z];
  // `Math.hypot` takes several times as long, and ways are looked for by many thousands of these.
  return Math.sqrt(offX * offX + offZ * offZ);
}
