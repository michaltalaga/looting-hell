import type { BattleFighter } from "./battleState";
import type { Point } from "./point";
import { metresBetween, partWay } from "./point";

/** How near two on their way from cell to cell may come to each other, in metres: nearly a cell, as wide as people are in their clothes. */
const PASSES_AT = 0.9;
/** How far everybody has gone from one look at how near they are to the next, in metres. */
const LOOKS_EVERY = 0.2;

/** Somebody on their way: where they are, and the spots they still come through. */
type Walker = Pick<BattleFighter, "at" | "route">;

/** Whether one who sets out now keeps clear of all these who are on their way already, everybody at the same pace, until all have arrived. */
export function passesClear(walker: Walker, others: readonly Walker[]): boolean {
  const longest = Math.max(...[walker, ...others].map(({ at, route }) => lengthOf([at, ...route])));
  for (let gone = 0; gone <= longest + LOOKS_EVERY; gone += LOOKS_EVERY) {
    const here = after(walker, gone);
    if (others.some((other) => metresBetween(here, after(other, gone)) < PASSES_AT)) return false;
  }
  return true;
}

/** Where somebody is once they have gone this many metres: at the end of their way if it isn't as long. */
function after({ at, route }: Walker, metres: number): Point {
  let [from, left] = [at, metres];
  for (const next of route) {
    const length = metresBetween(from, next);
    if (length > left) return partWay(from, next, left / length);
    [from, left] = [next, left - length];
  }
  return from;
}

function lengthOf(way: readonly Point[]): number {
  return way.slice(1).reduce((sum, spot, index) => sum + metresBetween(way[index] as Point, spot), 0);
}
