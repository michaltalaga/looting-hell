import type { BoardDraft, BoardRequirement } from "../../domain/battle/ports/boardMaking";
import type { GridSpace } from "../../domain/battle/ports/gridSpace";
import type { Area, Point } from "../../domain/battle/point";

/** How many ways across a board has at least, side by side: one in its west, one in its middle and one in its east. */
const LANES = 3;

const anywhere = () => true;

/**
 * Keeps every board one that can be crossed: it is cut into lanes from the south side to the north, and
 * each always has a way through that never leaves it, so the ways lie apart and no one spot closes them
 * all. No corner is walled in either, so whoever stands anywhere on the board can be reached.
 */
export function waysAcross(gridOf: (draft: BoardDraft) => GridSpace): BoardRequirement {
  return (draft, added) => {
    if (added.every(({ footing }) => footing === null)) return true;
    const space = gridOf({ ...draft, obstacles: [...draft.obstacles, ...added] });
    return isWhole(space) && lanesOf(draft.width).every((lane) => isCrossed(space, lane, draft.plan.deployment));
  };
}

/** The strips of ground side by side that a board this wide is cut into, each as [west edge, east edge]. */
function lanesOf(width: number): (readonly [number, number])[] {
  return Array.from({ length: LANES }, (_, lane) => [(width * lane) / LANES, (width * (lane + 1)) / LANES]);
}

/** Whether every open cell can be walked to from every other. */
function isWhole(space: GridSpace): boolean {
  return space.joinedTo(space.cells.slice(0, 1), anywhere).length === space.cells.length;
}

/** Whether someone can walk from as far south as the first side sets up to as far north as the second does, all the way inside the lane. */
function isCrossed(space: GridSpace, [west, east]: readonly [number, number], [south, north]: readonly Area[]): boolean {
  if (!south || !north) return true;
  const inLane = ({ x }: Point) => x >= west && x <= east;
  const starts = space.cells.filter((cell) => inLane(cell) && cell.z <= south.z1);
  return space.joinedTo(starts, inLane).some((cell) => cell.z >= north.z0);
}
