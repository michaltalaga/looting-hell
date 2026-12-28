import type { GridSpace, Walk } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";

/** Every cell somebody can walk to from here, in at most this many steps, over none that is closed. */
export function reachableFrom(from: Point, space: GridSpace, steps = Infinity, closed: readonly Point[] = []): readonly Walk[] {
  return space.reachable(from, steps, { occupied: (cell) => closed.some((other) => space.sameCell(other, cell)), stopsAt: () => false });
}

/** Whether something can lie on this cell in nobody's way: from here everywhere else is still to be walked to, with these cells closed as well. */
export function closesNoWay(cell: Point, from: Point, space: GridSpace, closed: readonly Point[] = []): boolean {
  const before = reachableFrom(from, space, Infinity, closed);
  return before.some(({ to }) => space.sameCell(to, cell)) && reachableFrom(from, space, Infinity, [...closed, cell]).length === before.length - 1;
}
