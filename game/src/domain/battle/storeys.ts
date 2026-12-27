import type { Footprint } from "./footprint";
import { covers, spotOf } from "./footprint";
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
