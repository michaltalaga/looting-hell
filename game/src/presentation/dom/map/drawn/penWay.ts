import type { Spot } from "../../../space/spot";

/** The pen's way is found over squares of the picture so many points wide: it goes through each that has lines in it. */
const SQUARE = 11;
/** A square has lines from this much ink on, as a share of its points. */
const INKED = 0.07;
/** With this much its lines are as thick as any. */
const FULL = 0.33;
/** How many squares away the pen looks for where a line goes on, before it is lifted. */
const REACH = 2;
/** What is weighed against how near the next square is, in squares: a turn right back, each square it leaves the leftmost one behind, and that square's lines being thin. */
const WEIGHED = { turn: 1.6, ahead: 0.14, thin: 1.2 } as const;
/** Lifted, the pen goes for what lies far left, however far off that is, rather than for what is near. */
const LIFTED = { near: 0.35 } as const;

/** One spot on the way of the pen. */
export interface PenSpot extends Spot {
  /** Whether the pen comes here above the paper, drawing nothing. */
  readonly lifted: boolean;
}

interface Square extends Spot {
  readonly column: number;
  readonly row: number;
  readonly mass: number;
}

/** The way of a pen that draws these lines: along each as far as it goes, then on to the next, all in all from left to right. */
export function penWay(ink: Float32Array, width: number, height: number): readonly PenSpot[] {
  const left = squaresOf(ink, width, height);
  const way: PenSpot[] = [];
  let at: Square | null = null;
  let heading: Spot = { x: 1, y: 0 };
  while (left.size > 0) {
    let leftmost = Number.POSITIVE_INFINITY;
    for (const { column } of left.values()) leftmost = Math.min(leftmost, column);
    const further: Square | null = at && whereItGoesOn(left, at, heading, leftmost);
    const next: Square | null = further ?? whereNext(left, at, leftmost);
    if (!next) break;
    if (at) heading = unit({ x: next.x - at.x, y: next.y - at.y });
    left.delete(keyOf(next.column, next.row));
    way.push({ x: next.x, y: next.y, lifted: further === null });
    at = next;
  }
  return way;
}

/** Where the line goes on that the pen is on: near, and straight ahead rather than back. */
function whereItGoesOn(left: ReadonlyMap<number, Square>, at: Square, heading: Spot, leftmost: number): Square | null {
  return best(near(left, at), ({ x, y, column, mass }) => {
    const ahead = unit({ x: x - at.x, y: y - at.y });
    const turn = (1 - ahead.x * heading.x - ahead.y * heading.y) / 2;
    return Math.hypot(x - at.x, y - at.y) / SQUARE + WEIGHED.turn * turn + WEIGHED.ahead * (column - leftmost) + WEIGHED.thin * (1 - Math.min(1, mass / FULL));
  });
}

/** Where the pen is put down again once a line is at its end. */
function whereNext(left: ReadonlyMap<number, Square>, at: Square | null, leftmost: number): Square | null {
  return best(left.values(), ({ column, x, y }) => column - leftmost + (at ? (LIFTED.near * Math.hypot(x - at.x, y - at.y)) / SQUARE : 0));
}

const keyOf = (column: number, row: number) => row * 10_000 + column;

/** The squares with lines in them, each as the middle of its ink. */
function squaresOf(ink: Float32Array, width: number, height: number): Map<number, Square> {
  const squares = new Map<number, Square>();
  for (let row = 0; row * SQUARE < height; row += 1) {
    for (let column = 0; column * SQUARE < width; column += 1) {
      let [mass, x, y] = [0, 0, 0];
      for (let down = row * SQUARE; down < Math.min(height, (row + 1) * SQUARE); down += 1) {
        for (let across = column * SQUARE; across < Math.min(width, (column + 1) * SQUARE); across += 1) {
          const here = ink[down * width + across] as number;
          mass += here;
          x += here * across;
          y += here * down;
        }
      }
      const share = mass / SQUARE ** 2;
      if (share >= INKED) squares.set(keyOf(column, row), { column, row, mass: share, x: x / mass, y: y / mass });
    }
  }
  return squares;
}

function* near(squares: ReadonlyMap<number, Square>, { column, row }: Square): Generator<Square> {
  for (let down = -REACH; down <= REACH; down += 1) {
    for (let across = -REACH; across <= REACH; across += 1) {
      const square = squares.get(keyOf(column + across, row + down));
      if (square) yield square;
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
