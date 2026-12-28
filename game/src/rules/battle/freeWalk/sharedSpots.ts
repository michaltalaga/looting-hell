import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot, metresBetween } from "../../../domain/battle/point";

/** The cells at a spot for this many to stand on, the nearest to it as one walks, so none behind a wall, and none where two would crowd each other; none that is taken, nor any on stairs or right at their ends, where they would stand in everybody's way, but the one that was asked for. */
export function cellsAt(space: GridSpace, to: Point, count: number, isTaken: (cell: Point) => boolean): readonly Point[] {
  const metres = (cell: Point) => metresBetween(cell, to);
  const nearest = isOpenCell(space, to) ? space.cellAt(to) : space.cells.reduce<Point | null>((best, cell) => (!best || metres(cell) < metres(best) ? cell : best), null);
  if (!nearest) return [];
  // Looked for ever further out, as there is nearly always room close by, and a board has thousands of cells.
  for (let [steps, before] = [FIRST_LOOK, -1];; steps *= 2) {
    const round = space.reachable(nearest, steps, { occupied: () => false, stopsAt: () => false });
    const free = [{ to: nearest, steps: 0 }, ...round].filter(({ to: cell }) => !isTaken(cell) && (cell === nearest || !space.isAtStairs(cell)));
    const cells = spacedOut(space, free.toSorted((one, other) => one.steps - other.steps || metres(one.to) - metres(other.to)).map((walk) => walk.to), count);
    if (cells.length === count || round.length === before) return cells;
    before = round.length;
  }
}

/** Whether a spot is the very middle of a cell one can stand on, as nearly all are that somebody is sent to: none is nearer to it. */
function isOpenCell(space: GridSpace, at: Point): boolean {
  const cell = space.cellAt(at);
  return cell !== null && isSameSpot(cell, at) && space.isOpen(at);
}

/** So many of these cells, the first ones on which nobody crowds anybody on one before. */
export function spacedOut(space: GridSpace, cells: Iterable<Point>, count: number): readonly Point[] {
  const chosen: Point[] = [];
  for (const cell of cells) {
    if (chosen.length === count) break;
    if (!chosen.some((other) => space.crowds(other, cell))) chosen.push(cell);
  }
  return chosen;
}

/** How many cells round a spot are looked at first. */
const FIRST_LOOK = 2;

/** Which of these spots each goes to, by their place in the list, so that nobody's way crosses another's: two change places as long as that makes the ways shorter, the long ones above all. */
export function sharedOut(from: readonly Point[], spots: readonly Point[]): readonly Point[] {
  const given = from.map((_, index) => spots[index] as Point);
  const far = (one: Point, other: Point) => metresBetween(one, other) ** 2;
  for (let changed = true; changed;) {
    changed = false;
    for (let one = 0; one < from.length; one += 1) {
      for (let other = one + 1; other < from.length; other += 1) {
        const [mine, theirs, my, their] = [from[one], from[other], given[one], given[other]] as [Point, Point, Point, Point];
        if (far(mine, their) + far(theirs, my) >= far(mine, my) + far(theirs, their) - SAME) continue;
        [given[one], given[other]] = [their, my];
        changed = true;
      }
    }
  }
  return given;
}

/** Ways that differ by less than this are as long as each other. */
const SAME = 1e-6;
