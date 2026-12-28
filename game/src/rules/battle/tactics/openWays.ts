import type { GridSpace, Walk } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";

/** Every cell somebody can walk to from here, in at most this many steps, over nothing that closes these. */
export function reachableFrom(from: Point, space: GridSpace, steps = Infinity, closed: readonly Point[] = []): readonly Walk[] {
  return space.reachable(from, steps, { occupied: space.lyingAt(closed), stopsAt: () => false });
}

/** Whether something can lie on this cell in nobody's way: from here everywhere else is still to be walked to, with these cells closed as well. */
export function closesNoWay(cell: Point, from: Point, space: GridSpace, closed: readonly Point[] = []): boolean {
  const [isClosed, isUnderIt, isEither] = [space.lyingAt(closed), space.lyingAt([cell]), space.lyingAt([...closed, cell])];
  const before = space.joinedTo([from], (at) => !isClosed(at));
  const beside = before.filter((at) => !isUnderIt(at)).length;
  return beside < before.length && !space.treadsOn(from, cell) && space.joinedTo([from], (at) => !isEither(at)).length === beside;
}
