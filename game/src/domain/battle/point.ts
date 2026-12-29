import { within } from "../shares";

/** How far one step leads, in metres: what Move, ranges and how far a blow is heard are counted in. */
export const METRES_A_STEP = 1.2;

/** A spot on the battlefield: across (x) and along (z) the board, in metres from its corner. */
export interface Point {
  readonly x: number;
  readonly z: number;
  /** How high over the ground of the board, in metres: on the upper floor of a house, or on its stairs, and below 0 in its cellar. Left out on the ground itself. */
  readonly y?: number;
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

/** How high a spot is over the ground of the board, in metres. */
export function heightOf({ y = 0 }: Point): number {
  return y;
}

/** The spot this high over the ground right above or below another. */
export function atHeight({ x, z }: Point, y: number): Point {
  return y === 0 ? { x, z } : { x, z, y };
}

export function isSameSpot(one: Point, other: Point): boolean {
  return one.x === other.x && one.z === other.z && heightOf(one) === heightOf(other);
}

/** How many metres two spots are apart, their heights and all. */
export function metresBetween(one: Point, other: Point): number {
  const [x, y, z] = [one.x - other.x, heightOf(one) - heightOf(other), one.z - other.z];
  // `Math.hypot` takes several times as long, and a battle asks this many thousands of times.
  return Math.sqrt(x * x + y * y + z * z);
}

/** How many metres two spots are apart over the board, whatever their heights. */
export function metresAcross(one: Point, other: Point): number {
  const [x, z] = [one.x - other.x, one.z - other.z];
  return Math.sqrt(x * x + z * z);
}

/** The spot this share of the way from one to another. */
export function partWay(from: Point, to: Point, share: number): Point {
  const part = (start: number, end: number) => start + (end - start) * share;
  return atHeight({ x: part(from.x, to.x), z: part(from.z, to.z) }, part(heightOf(from), heightOf(to)));
}

/** How many metres a spot is from the straight way between two others where that is nearest to it. */
export function metresFromWay(spot: Point, from: Point, to: Point): number {
  const [x, y, z] = [to.x - from.x, heightOf(to) - heightOf(from), to.z - from.z];
  const length = x * x + y * y + z * z;
  const share = length === 0 ? 0 : within(((spot.x - from.x) * x + (heightOf(spot) - heightOf(from)) * y + (spot.z - from.z) * z) / length);
  const [offX, offY, offZ] = [from.x + share * x - spot.x, heightOf(from) + share * y - heightOf(spot), from.z + share * z - spot.z];
  return Math.sqrt(offX * offX + offY * offY + offZ * offZ);
}
