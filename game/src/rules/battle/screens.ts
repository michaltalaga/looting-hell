import type { Obstacle } from "../../domain/battle/board";
import type { Point } from "../../domain/battle/point";

/** How wide the squares are that what stands on a board is sorted into, in metres: about as far as people look at each other. */
const SQUARE = 8;
/** More rows of squares than any board has, so that each square has a number of its own. */
const ROWS_AT_MOST = 1000;

/** Something that may stand between two spots, and how far from its middle it reaches at most. */
interface Screen {
  readonly obstacle: Obstacle;
  readonly reach: number;
}

/**
 * What may stand between two spots of a board, sorted by where it is: most of it lies far off any line, and is never even
 * looked at. Who sees whom is asked thousands of times over for the ground that a single guard watches.
 */
export class Screens {
  /** What stands in each square or reaches into it, by the square's number. */
  private readonly bySquare = new Map<number, Screen[]>();

  constructor(obstacles: readonly Obstacle[]) {
    for (const obstacle of obstacles) {
      const { at, width, depth } = obstacle.footprint;
      const reach = Math.hypot(width, depth) / 2;
      for (const square of squaresBetween({ x: at.x - reach, z: at.z - reach }, { x: at.x + reach, z: at.z + reach })) {
        const there = this.bySquare.get(square);
        if (there) there.push({ obstacle, reach });
        else this.bySquare.set(square, [{ obstacle, reach }]);
      }
    }
  }

  /** Whether this is so of anything near the straight line between two spots; asked twice, maybe, of something large. */
  hasBetween(from: Point, to: Point, isSo: (obstacle: Obstacle) => boolean): boolean {
    for (const square of squaresBetween(from, to)) {
      for (const screen of this.bySquare.get(square) ?? []) if (isNearLine(screen, from, to) && isSo(screen.obstacle)) return true;
    }
    return false;
  }
}

/** The numbers of the squares in the upright rectangle between two corners. */
function squaresBetween(one: Point, other: Point): readonly number[] {
  const [left, right] = [Math.floor(Math.min(one.x, other.x) / SQUARE), Math.floor(Math.max(one.x, other.x) / SQUARE)];
  const [near, far] = [Math.floor(Math.min(one.z, other.z) / SQUARE), Math.floor(Math.max(one.z, other.z) / SQUARE)];
  const squares: number[] = [];
  for (let column = left; column <= right; column += 1) for (let row = near; row <= far; row += 1) squares.push(column * ROWS_AT_MOST + row);
  return squares;
}

/** Whether a line between two spots, seen from above, comes as near to the middle of something as any part of that is. */
function isNearLine({ obstacle: { footprint: { at } }, reach }: Screen, from: Point, to: Point): boolean {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const length = x * x + z * z;
  const share = length === 0 ? 0 : Math.min(1, Math.max(0, ((at.x - from.x) * x + (at.z - from.z) * z) / length));
  const [offX, offZ] = [from.x + share * x - at.x, from.z + share * z - at.z];
  return offX * offX + offZ * offZ <= reach * reach;
}
