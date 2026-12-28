import type { Board } from "./board";
import { doorsOf, isAtDoor } from "./doors";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";
import { floorUnder } from "./storeys";

/** Whether a cell is on stairs or the one before or beyond them, where whoever stands is in everybody's way. */
export function isAtStairs(space: Pick<GridSpace, "neighbours">, cell: Point): boolean {
  return [cell, ...space.neighbours(cell)].some((one) => floorUnder(one) === null);
}

/** Whether others have to come over this cell to get anywhere: it is at stairs, or on either side of a door. Nothing is left lying there. */
export function isInPassage(board: Pick<Board, "obstacles">, space: GridSpace, cell: Point): boolean {
  return isAtStairs(space, cell) || doorsOf(board).some((door) => isAtDoor(door, cell, space));
}
