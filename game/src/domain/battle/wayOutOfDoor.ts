import type { BattleFighter, BattleFighterId, BattleState } from "./battleState";
import { isStanding } from "./battleState";
import type { Footprint } from "./footprint";
import { seenFrom, spotOf } from "./footprint";
import type { GridSpace } from "./ports/gridSpace";
import type { Point } from "./point";
import { metresBetween, metresFromWay } from "./point";

/** How far behind a door, in metres, whoever comes out of it sets out from. */
const SETS_OUT = 1.6;
/** How far before it they come to stand, in metres: clear of the door as it falls shut behind them, and at the furthest. */
const COMES_TO = { least: 1.9, most: 3.6 };
/** So much nearer than that a cell may be, in metres, as cells lie where they lie. */
const METRES_SHORT = 0.3;
/** How near to their way nobody else may stand, in metres from middle to middle. */
const BESIDE_THE_WAY = 1.1;
/** How many steps whoever stands there is sent back at the most. */
const SENT_BACK = 3;

/** The way out of a door: from behind it to this cell, and where those who stood in the way end. */
export interface WayOut {
  readonly from: Point;
  readonly at: Point;
  readonly sentBack: ReadonlyMap<BattleFighterId, Point>;
}

/** The way out as people stand now: past them to the nearest cell before the door, or else to one from which as few as can be have to go back; null where there is no room for that. */
export function wayOutOf(doorway: Footprint, { fighters }: Pick<BattleState, "fighters">, space: GridSpace): WayOut | null {
  const from = spotOf(doorway, 0, -SETS_OUT);
  const standing = fighters.filter(isStanding);
  const cells = nearestFirst(space, spotOf(doorway, 0, COMES_TO.least), COMES_TO.most).filter((cell) => isBefore(doorway, cell));
  const inTheWay = (at: Point) => standing.filter((fighter) => metresFromWay(fighter.at, from, at) < BESIDE_THE_WAY).length;
  for (const at of cells.toSorted((one, other) => inTheWay(one) - inTheWay(other))) {
    const sentBack = sendingBack(standing, { from, at }, space);
    if (sentBack) return { from, at, sentBack };
  }
  return null;
}

/** Whether a spot is right before a door, where whoever comes out of it goes. */
export function isBeforeDoor(doorway: Footprint, at: Point): boolean {
  return metresFromWay(at, doorway.at, spotOf(doorway, 0, COMES_TO.least)) < BESIDE_THE_WAY;
}

/** Well out of the door, and straight ahead rather than along the wall it is in. */
function isBefore(doorway: Footprint, cell: Point): boolean {
  const { x, z } = seenFrom(doorway, cell);
  return z >= COMES_TO.least - METRES_SHORT && Math.hypot(x, z) <= COMES_TO.most && Math.abs(x) <= z;
}

/** Where each of those in the way goes back to: the nearest cell off it that nobody else is at; null where one of them has none. */
function sendingBack(standing: readonly BattleFighter[], { from, at }: Pick<WayOut, "from" | "at">, space: GridSpace): ReadonlyMap<BattleFighterId, Point> | null {
  const isOffTheWay = (spot: Point) => metresFromWay(spot, from, at) >= BESIDE_THE_WAY;
  const [staying, inTheWay] = [standing.filter((fighter) => isOffTheWay(fighter.at)), standing.filter((fighter) => !isOffTheWay(fighter.at))];
  const taken = staying.map((fighter) => fighter.route.at(-1) ?? fighter.at);
  const sentBack = new Map<BattleFighterId, Point>();
  for (const fighter of inTheWay) {
    const isCrowded = space.crowding(taken);
    const to = nearestFirst(space, fighter.at, SENT_BACK * space.metresAStep).find((cell) => isOffTheWay(cell) && !isCrowded(cell) && space.canSee(fighter.at, cell));
    if (!to) return null;
    sentBack.set(fighter.id, to);
    taken.push(to);
  }
  return sentBack;
}

/** The open cells no further from a spot than this, the nearest first. */
function nearestFirst(space: GridSpace, at: Point, metres: number): readonly Point[] {
  return space.within(at, metres / space.metresAStep).toSorted((one, other) => metresBetween(one, at) - metresBetween(other, at));
}
