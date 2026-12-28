import type { Spot } from "../../../space/spot";
import type { Hand } from "./hands";

/** One spot on the way of a tool. */
export interface WaySpot extends Spot {
  /** Whether the tool comes here above the paper, doing nothing. */
  readonly lifted: boolean;
}

interface Square extends Spot {
  readonly column: number;
  readonly row: number;
  readonly mass: number;
}

/** The way of a tool that does all there is to be done, so much in each point, from 0 to 1: along what hangs together as far as that goes, then on to the next, all in all from left to right. */
export function wayOver(toDo: Float32Array, width: number, height: number, hand: Hand): readonly WaySpot[] {
  const left = squaresOf(toDo, width, height, hand);
  const way: WaySpot[] = [];
  let at: Square | null = null;
  let heading: Spot = { x: 1, y: 0 };
  while (left.size > 0) {
    let leftmost = Number.POSITIVE_INFINITY;
    for (const { column } of left.values()) leftmost = Math.min(leftmost, column);
    const further: Square | null = at && whereItGoesOn(left, at, heading, leftmost, hand);
    const next: Square | null = further ?? whereNext(left, at, leftmost, hand);
    if (!next) break;
    if (at) heading = unit({ x: next.x - at.x, y: next.y - at.y });
    left.delete(keyOf(next.column, next.row));
    way.push({ x: next.x, y: next.y, lifted: further === null });
    at = next;
  }
  return way;
}

/** Where that goes on which the tool is on: near, and straight ahead rather than back. */
function whereItGoesOn(left: ReadonlyMap<number, Square>, at: Square, heading: Spot, leftmost: number, { square, full, reach, weighed }: Hand): Square | null {
  return best(near(left, at, reach), ({ x, y, column, mass }) => {
    const ahead = unit({ x: x - at.x, y: y - at.y });
    const turn = (1 - ahead.x * heading.x - ahead.y * heading.y) / 2;
    return Math.hypot(x - at.x, y - at.y) / square + weighed.turn * turn + weighed.ahead * (column - leftmost) + weighed.little * (1 - Math.min(1, mass / full));
  });
}

/** Where the tool is put down again once nothing is left near it. */
function whereNext(left: ReadonlyMap<number, Square>, at: Square | null, leftmost: number, hand: Hand): Square | null {
  return best(left.values(), ({ column, x, y }) => column - leftmost + (at ? (hand.near * Math.hypot(x - at.x, y - at.y)) / hand.square : 0));
}

const keyOf = (column: number, row: number) => row * 10_000 + column;

/** The squares with something to be done in them, each as the middle of that. */
function squaresOf(toDo: Float32Array, width: number, height: number, { square, enough }: Hand): Map<number, Square> {
  const squares = new Map<number, Square>();
  for (let row = 0; row * square < height; row += 1) {
    for (let column = 0; column * square < width; column += 1) {
      let [mass, x, y] = [0, 0, 0];
      for (let down = row * square; down < Math.min(height, (row + 1) * square); down += 1) {
        for (let across = column * square; across < Math.min(width, (column + 1) * square); across += 1) {
          const here = toDo[down * width + across] as number;
          mass += here;
          x += here * across;
          y += here * down;
        }
      }
      const share = mass / square ** 2;
      if (share >= enough) squares.set(keyOf(column, row), { column, row, mass: share, x: x / mass, y: y / mass });
    }
  }
  return squares;
}

function* near(squares: ReadonlyMap<number, Square>, { column, row }: Square, reach: number): Generator<Square> {
  for (let down = -reach; down <= reach; down += 1) {
    for (let across = -reach; across <= reach; across += 1) {
      const found = squares.get(keyOf(column + across, row + down));
      if (found) yield found;
    }
  }
}

function best(squares: Iterable<Square>, cost: (square: Square) => number): Square | null {
  let found: Square | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const square of squares) {
    const own = cost(square);
    if (own >= least) continue;
    least = own;
    found = square;
  }
  return found;
}

function unit({ x, y }: Spot): Spot {
  const long = Math.hypot(x, y) || 1;
  return { x: x / long, y: y / long };
}
