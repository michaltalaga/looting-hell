import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";

/** The cells at a spot for this many to stand on, the nearest to it as one walks, so none behind a wall; none that is taken. */
export function cellsAt(space: GridSpace, to: Point, count: number, isTaken: (cell: Point) => boolean): readonly Point[] {
  const metres = (cell: Point) => Math.hypot(cell.x - to.x, cell.z - to.z);
  const nearest = space.cells.reduce<Point | null>((best, cell) => (!best || metres(cell) < metres(best) ? cell : best), null);
  if (!nearest) return [];
  // Looked for ever further out, as there is nearly always room close by, and a board has thousands of cells.
  for (let steps = FIRST_LOOK;; steps *= 2) {
    const round = space.reachable(nearest, steps, { occupied: () => false, stopsAt: () => false });
    const free = [{ to: nearest, steps: 0 }, ...round].filter(({ to: cell }) => !isTaken(cell));
    const isAll = !round.some((walk) => walk.steps === steps);
    if (free.length >= count || isAll) return free.toSorted((one, other) => one.steps - other.steps || metres(one.to) - metres(other.to)).slice(0, count).map((walk) => walk.to);
  }
}

/** How many cells round a spot are looked at first. */
const FIRST_LOOK = 2;

/** Which of these spots each goes to, by their place in the list, so that nobody's way crosses another's: two change places as long as that makes the ways shorter, the long ones above all. */
export function sharedOut(from: readonly Point[], spots: readonly Point[]): readonly Point[] {
  const given = from.map((_, index) => spots[index] as Point);
  const far = (one: Point, other: Point) => (one.x - other.x) ** 2 + (one.z - other.z) ** 2;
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
