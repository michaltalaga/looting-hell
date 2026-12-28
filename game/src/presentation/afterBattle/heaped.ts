/** How large a thing is as it lies there, in metres. */
export interface Lying {
  readonly wide: number;
  readonly deep: number;
  readonly high: number;
  /** Whether it stands upright, as it was set down, and doesn't lie as it fell. */
  readonly stands?: boolean;
}

/** Where a thing comes to lie on a heap: how far to the right of its middle, how far behind and how high over the ground, in metres, and how far it is turned, in radians. */
export interface Rest {
  readonly x: number;
  readonly z: number;
  readonly high: number;
  readonly turn: number;
}

/** The ground a heap is on is looked at in squares so wide, to so far from its middle, in metres. */
const SQUARE = 0.04;
export const HEAP_REACH = 0.75;
/** A thing lies this far from the middle at the most, tried in steps of so much, in metres. */
const TRIED = { furthest: 0.56, step: 0.08 } as const;
/** What stands is best this far behind the middle, and what lies so far before it, where nothing hides it, in metres. */
const BEST = { stands: 0.24, lies: -0.2 } as const;
/** A spot is as bad as it is high; so is one that leaves a thing hanging over nothing, by this much of how deep that is, and one away from where such a thing is best, by this much of how far. */
const BAD = { hangs: 0.7, off: 0.35 } as const;
/** Things lie turned to either side of straight, no further than this, in radians, each otherwise. */
const TURNED = [0.35, -0.5, 0.12, -0.2, 0.55] as const;

/** Heaps things up one after another as they come: each lies on whatever is there already, as low, as near to the middle and as firmly as it can. */
export function heaped(things: readonly Lying[]): readonly Rest[] {
  const heights = new Map<string, number>();
  const heightAt = (square: string) => heights.get(square) ?? 0;
  return things.map((thing, index) => {
    const turn = TURNED[index % TURNED.length] as number;
    const spots = OFFSETS.map(({ x, z }) => {
      const squares = squaresUnder(thing, { x, z, turn });
      const under = squares.map(heightAt);
      const high = Math.max(0, ...under);
      const hangs = high - under.reduce((sum, height) => sum + height, 0) / Math.max(1, under.length);
      return { rest: { x, z, high, turn }, squares, bad: high + BAD.hangs * hangs + BAD.off * Math.hypot(x, z - (thing.stands ? BEST.stands : BEST.lies)) };
    });
    const best = spots.reduce((one, other) => (other.bad < one.bad ? other : one));
    for (const square of best.squares) heights.set(square, best.rest.high + thing.high);
    return best.rest;
  });
}

/** The spots a thing may lie on, the middle first. */
const OFFSETS = steps(TRIED.furthest, TRIED.step).flatMap((x) => steps(TRIED.furthest, TRIED.step).map((z) => ({ x, z }))).filter(({ x, z }) => Math.hypot(x, z) <= TRIED.furthest);

/** The squares of the ground that a thing lies over. */
function squaresUnder({ wide, deep }: Lying, { x, z, turn }: Omit<Rest, "high">): readonly string[] {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const reach = Math.hypot(wide, deep) / 2 + SQUARE;
  return steps(reach, SQUARE).flatMap((across) => steps(reach, SQUARE).flatMap((along) => {
    const [column, row] = [Math.round((x + across) / SQUARE), Math.round((z + along) / SQUARE)];
    const [right, behind] = [column * SQUARE - x, row * SQUARE - z];
    const isUnder = Math.abs(right * cos - behind * sin) <= wide / 2 && Math.abs(right * sin + behind * cos) <= deep / 2;
    return isUnder ? [`${column} ${row}`] : [];
  }));
}

function steps(to: number, by: number): readonly number[] {
  const count = Math.floor(to / by);
  return Array.from({ length: 2 * count + 1 }, (_, step) => (step - count) * by);
}
