import type { Point } from "./point";
import { metresBetween } from "./point";
import type { GridSpace } from "./ports/gridSpace";

/** Tells of a cell whether one of these is in the way of somebody who comes to it from here; whoever is too near to them already may still go away from them. */
export function inTheWayFrom(from: Point, others: readonly Point[], space: Pick<GridSpace, "crowds" | "crowding">): (cell: Point) => boolean {
  const isCrowded = space.crowding(others);
  return (cell) => isCrowded(cell) && others.some((other) => space.crowds(other, cell) && metresBetween(other, cell) < metresBetween(other, from));
}
