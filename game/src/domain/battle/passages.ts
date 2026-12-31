import type { Board } from "./board";
import { doorsOf, isInWayOf } from "./doors";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";

/** Whether others have to come over this cell to get anywhere: it is at stairs, or before or behind a door. Nothing is left lying there. */
export function isInPassage(board: Pick<Board, "obstacles">, space: GridSpace, cell: Point): boolean {
  return space.isAtStairs(cell) || doorsOf(board).some((door) => isInWayOf(door, cell, space));
}
