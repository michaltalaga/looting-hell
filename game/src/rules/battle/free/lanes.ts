import type { Obstacle } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { covers, spotOf } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { atHeight, heightOf, metresBetween } from "../../../domain/battle/point";
import type { Stairs } from "../../../domain/battle/storeys";
import { heightOn, STOREY } from "../../../domain/battle/storeys";
import { FIGHTER_ROOM } from "../hexLattice";
import { CELL } from "./fineLattice";

/** How far beyond both ends of stairs people still go in line with them, in metres. */
const LANDING = 2 * CELL;

/** A place with room for one file, whichever way it is turned: a doorway, or stairs. Whoever comes through goes along its middle, from spot to spot. */
export interface Lane {
  /** All the ground of it, as high as its beginning. */
  readonly ground: Footprint;
  /** The spots along its middle, from its back to its front, up stairs. */
  readonly spots: readonly Point[];
  /** The ground that belongs to it alone on the floors it leads over, where there are no other cells. */
  readonly own: readonly Footprint[];
  readonly isStairs: boolean;
  /** How high it is at a spot on it. */
  heightAt(spot: Point): number;
}

/** The lane through a doorway: as far to both sides of the wall as nobody could stand but in line with it. */
export function doorwayLane({ footprint }: Pick<Obstacle, "footprint">): Lane {
  const ground = { ...footprint, depth: footprint.depth + 2 * FIGHTER_ROOM };
  return { ground, spots: alongMiddle(ground), own: [ground], isStairs: false, heightAt: () => heightOf(footprint.at) };
}

/** The lane up stairs, from right before them to right beyond them on the next floor. */
export function stairsLane(stairs: Stairs): Lane {
  const ground = { ...stairs, depth: stairs.depth + 2 * LANDING };
  const landing = (end: 1 | -1, height: number): Footprint => ({ ...stairs, at: atHeight(spotOf(stairs, 0, (end * (stairs.depth + LANDING)) / 2), height), depth: LANDING });
  const foot = heightOf(stairs.at);
  return { ground, spots: alongMiddle(ground).map((spot) => atHeight(spot, heightOn(stairs, spot))), own: [landing(-1, foot), landing(1, foot + STOREY)], isStairs: true, heightAt: (spot) => heightOn(stairs, spot) };
}

/** The number of the spot of a lane that somebody here is at, or null where they are beside it, or under or over it. */
export function spotIn(lane: Lane, at: Point): number | null {
  return covers(lane.ground, at) ? spotNear(lane, at) : null;
}

/** The number of the spot of a lane that is nearest to somebody here, or null where they are under or over it. */
export function spotNear({ spots }: Lane, at: Point): number | null {
  const nearest = spots.reduce((best, spot, index) => (flat(spot, at) < flat(spots[best] as Point, at) ? index : best), 0);
  return Math.abs(heightOf(spots[nearest] as Point) - heightOf(at)) < STOREY / 2 ? nearest : null;
}

const flat = (one: Point, other: Point): number => metresBetween(atHeight(one, 0), atHeight(other, 0));

/** Spots a cell apart, or a little more or less, evenly along the middle of some ground. */
function alongMiddle(ground: Footprint): readonly Point[] {
  const count = Math.max(2, Math.round(ground.depth / CELL));
  return Array.from({ length: count }, (_, index) => spotOf(ground, 0, ((index + 0.5) / count - 0.5) * ground.depth));
}
