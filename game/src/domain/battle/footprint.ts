import { within } from "../shares";
import type { Area, Point } from "./point";
import { atHeight, heightOf, metresFromWay } from "./point";

/** So little that sums in floating point may be off by it, in square metres. */
const A_HAIR = 1e-6;

/** A rectangle of ground under something, turned any way round its middle. It lies as high as its middle does; whatever asks of it only which spots lie over or under it says nothing of heights. */
export interface Footprint {
  readonly at: Point;
  readonly width: number;
  readonly depth: number;
  /** Which way it is turned, in degrees clockwise seen from above: 0 faces +Z. */
  readonly turn: number;
  /** The corners of the ground it takes of that rectangle, in order round it, along its own +X and +Z from its middle, where it isn't all of it: the floor of a round house, or of one with wings. */
  readonly outline?: readonly Point[];
}

/** Where a spot of a turned thing lies on the board: given to the thing's own +X and +Z from its middle. */
export function spotOf({ at, turn }: Pick<Footprint, "at" | "turn">, x: number, z: number): Point {
  const [sin, cos] = sinCos(turn);
  return atHeight({ x: at.x + x * cos + z * sin, z: at.z - x * sin + z * cos }, heightOf(at));
}

/** The ground a rectangle that lies along the board's sides covers. */
export function footprintOver({ x0, z0, x1, z1 }: Area): Footprint {
  return { at: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, width: x1 - x0, depth: z1 - z0, turn: 0 };
}

export function cornersOf(footprint: Footprint): readonly Point[] {
  const [x, z] = [footprint.width / 2, footprint.depth / 2];
  return [spotOf(footprint, -x, -z), spotOf(footprint, x, -z), spotOf(footprint, x, z), spotOf(footprint, -x, z)];
}

/** Metres from a spot to the nearest point of the ground covered: 0 on it. */
export function distanceTo(footprint: Footprint, spot: Point): number {
  const { x, z } = seenFrom(footprint, spot);
  return Math.hypot(Math.max(0, Math.abs(x) - footprint.width / 2), Math.max(0, Math.abs(z) - footprint.depth / 2));
}

/** The point of the ground covered that is nearest to a spot: that spot itself where it is on it. */
export function nearestOn(footprint: Footprint, spot: Point): Point {
  const { x, z } = seenFrom(footprint, spot);
  const held = (along: number, half: number) => Math.min(half, Math.max(-half, along));
  return spotOf(footprint, held(x, footprint.width / 2), held(z, footprint.depth / 2));
}

/** Metres from a spot on the ground covered to the nearest side of that; below 0 beside it. */
export function roomWithin(footprint: Footprint, spot: Point): number {
  const { x, z } = seenFrom(footprint, spot);
  return Math.min(footprint.width / 2 - Math.abs(x), footprint.depth / 2 - Math.abs(z));
}

export function covers(footprint: Footprint, spot: Point): boolean {
  return distanceTo(footprint, spot) === 0 && (!footprint.outline || isInside(footprint.outline, seenFrom(footprint, spot)));
}

/** Whether a spot lies within these corners: a line from it to one side then goes over an odd number of their sides. */
function isInside(corners: readonly Point[], { x, z }: Point): boolean {
  const crossed = corners.filter((corner, index) => {
    const next = corners[(index + 1) % corners.length] as Point;
    return corner.z > z !== next.z > z && x < corner.x + ((next.x - corner.x) * (z - corner.z)) / (next.z - corner.z);
  });
  return crossed.length % 2 === 1;
}

/** Whether the straight line from one spot to another goes over the ground covered. */
export function liesBetween(footprint: Footprint, from: Point, to: Point): boolean {
  return sharesOver(footprint, from, to) !== null;
}

/** Between which shares of the straight way from one spot to another it goes over the ground covered; null where it doesn't. */
export function sharesOver(footprint: Footprint, from: Point, to: Point): readonly [number, number] | null {
  // Most of what stands on a board is nowhere near a way, and that is quickly told.
  if (passesFarBeside(footprint, from, to)) return null;
  const [start, end] = [seenFrom(footprint, from), seenFrom(footprint, to)];
  // The shares of the way at which the line is between two opposite sides, for both pairs of sides.
  const [across, along] = [sharesWithin(start.x, end.x, footprint.width / 2), sharesWithin(start.z, end.z, footprint.depth / 2)];
  const [first, last] = [Math.max(0, across[0], along[0]), Math.min(1, across[1], along[1])];
  return first < last ? [first, last] : null;
}

/** Whether the straight way from one spot to another stays further from the middle of the ground covered than any of its corners is. */
function passesFarBeside({ at, width, depth }: Footprint, from: Point, to: Point): boolean {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const [toMiddleX, toMiddleZ] = [at.x - from.x, at.z - from.z];
  const length = x * x + z * z;
  const share = length === 0 ? 0 : within((toMiddleX * x + toMiddleZ * z) / length);
  const [offX, offZ] = [toMiddleX - share * x, toMiddleZ - share * z];
  return offX * offX + offZ * offZ > (width * width + depth * depth) / 4 + A_HAIR;
}

/** Whether the straight way from one spot to another comes nearer than this many metres to the ground covered. */
export function passesWithin(footprint: Footprint, from: Point, to: Point, metres: number): boolean {
  return distanceToWay(footprint, from, to) < metres;
}

/** Metres from the straight way between two spots to the nearest point of the ground covered: 0 where it goes over that. */
export function distanceToWay(footprint: Footprint, from: Point, to: Point): number {
  if (liesBetween(footprint, from, to)) return 0;
  // Beside each other, one of them comes nearest to the other with an end or a corner.
  return Math.min(distanceTo(footprint, from), distanceTo(footprint, to), ...cornersOf(footprint).map((corner) => metresFromWay(corner, from, to)));
}

/** Between which shares of the way from one number to another it is no further than this from 0; from infinity on where it never is. */
function sharesWithin(from: number, to: number, reach: number): readonly [number, number] {
  if (from === to) return Math.abs(from) < reach ? [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY] : [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const shares = [(-reach - from) / (to - from), (reach - from) / (to - from)] as const;
  return [Math.min(...shares), Math.max(...shares)];
}

/** Whether two things stand nearer to each other than this many metres, measured along the sides of either. */
export function areNearer(one: Footprint, other: Footprint, metres: number): boolean {
  const corners = [cornersOf(one), cornersOf(other)] as const;
  // Two rectangles lie apart exactly when they do so seen along a side of one of them.
  return [one.turn, one.turn + 90, other.turn, other.turn + 90].every((turn) => {
    const [sin, cos] = sinCos(turn);
    const [mine, theirs] = corners.map((points) => points.map(({ x, z }) => x * sin + z * cos)) as [number[], number[]];
    return Math.min(...mine) < Math.max(...theirs) + metres && Math.min(...theirs) < Math.max(...mine) + metres;
  });
}

/** A spot of the board as a turned thing has it: along the thing's own +X and +Z from its middle. */
export function seenFrom({ at, turn }: Pick<Footprint, "at" | "turn">, spot: Point): Point {
  const [sin, cos] = sinCos(turn);
  const [x, z] = [spot.x - at.x, spot.z - at.z];
  return { x: x * cos - z * sin, z: x * sin + z * cos };
}

function sinCos(degrees: number): readonly [number, number] {
  const turn = (degrees * Math.PI) / 180;
  return [Math.sin(turn), Math.cos(turn)];
}
