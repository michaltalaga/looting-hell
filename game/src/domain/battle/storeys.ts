import type { Footprint } from "./footprint";
import { covers, seenFrom, spotOf } from "./footprint";
import type { Point } from "./point";
import { atHeight, heightOf } from "./point";

/** How high every storey of a house is, from its floor to the next one, in metres: two hexes, so stairs two hexes long lead up through it. */
export const STOREY = 2.4;

/** Heights that differ by less than this, in metres, are the same. */
export const A_HAIR = 1e-6;

/** Which storey something is on: 0 is the ground, 1 the upper floor, -1 the cellar. */
export type Level = number;

/** How high the floor of a storey lies over the ground, in metres. */
export function floorHeight(level: Level): number {
  return level * STOREY;
}

/** The storey a spot is on; on stairs, the one whose floor is nearer. */
export function levelOf(at: Point): Level {
  // Never -0, which counts as another number here and there.
  return Math.round(heightOf(at) / STOREY) + 0;
}

/** The storey on whose floor a spot is, or null on the way up or down between two. */
export function floorUnder(at: Point): Level | null {
  const level = levelOf(at);
  return Math.abs(heightOf(at) - floorHeight(level)) < A_HAIR ? level : null;
}

/** Whether a spot is on this floor, not only over or under it. */
export function isOnFloor(floor: Footprint, at: Point): boolean {
  return levelOf(floor.at) === levelOf(at) && covers(floor, at);
}

/** The ground that stairs take, as wide as they are and as long as they go: they lie as high as their foot does, and lead up a storey toward their front. */
export type Stairs = Footprint;

/** Where stairs begin at the bottom and end at the top: the middle of their first and of their last edge. */
export function endsOf(stairs: Stairs): { readonly foot: Point; readonly head: Point } {
  const [foot, head] = [spotOf(stairs, 0, -stairs.depth / 2), spotOf(stairs, 0, stairs.depth / 2)];
  return { foot, head: atHeight(head, heightOf(foot) + STOREY) };
}

/** How high stairs are at a spot on them, or beside or beyond them as they are next to it. */
export function heightOn(stairs: Stairs, spot: Point): number {
  const foot = heightOf(stairs.at);
  return Math.min(foot + STOREY, Math.max(foot, slopeOver(stairs, spot)));
}

/** How high the slope of stairs is at a spot, as if it went on beyond both their ends. */
export function slopeOver(stairs: Stairs, spot: Point): number {
  return heightOf(stairs.at) + STOREY * (seenFrom(stairs, spot).z / stairs.depth + 0.5);
}

/** The floors and the stairs of the houses of a battlefield. */
export interface HouseStoreys {
  readonly floors: readonly Footprint[];
  readonly stairs: readonly Stairs[];
}

/** The stairs that a spot is on, between the floors at their ends. */
export function flightAt(stairs: readonly Stairs[], at: Point): Stairs | undefined {
  return floorUnder(at) === null ? stairs.find((flight) => covers(flight, at) && Math.abs(heightOn(flight, at) - heightOf(at)) < STOREY / 2) : undefined;
}

/** How much higher the stairs that a spot is on get with each metre over the board, across it and along it: nothing off them. */
export function riseAt(stairs: readonly Stairs[], at: Point): Point {
  const flight = flightAt(stairs, at);
  if (!flight) return { x: 0, z: 0 };
  const { foot, head } = endsOf(flight);
  const steep = STOREY / flight.depth ** 2;
  return { x: (head.x - foot.x) * steep, z: (head.z - foot.z) * steep };
}

/** Whether stairs come up through a floor here, so that it has a hole. */
export function isStairwell({ stairs }: Pick<HouseStoreys, "stairs">, level: Level, at: Point): boolean {
  return stairs.some((flight) => levelOf(flight.at) === level - 1 && covers(flight, at));
}

/** How high the floor, the stairs or the ground lies that something falls onto from here. */
export function heightBelow(storeys: HouseStoreys, at: Point): number {
  const { floors, stairs } = storeys;
  const height = heightOf(at) + A_HAIR;
  const under = [
    ...(isStairwell(storeys, 0, at) ? [] : [0]),
    ...floors.filter((floor) => covers(floor, at) && !isStairwell(storeys, levelOf(floor.at), at)).map((floor) => heightOf(floor.at)),
    ...stairs.filter((flight) => covers(flight, at)).map((flight) => heightOn(flight, at)),
  ];
  return Math.max(...under.filter((each) => each <= height), Math.min(...under));
}
