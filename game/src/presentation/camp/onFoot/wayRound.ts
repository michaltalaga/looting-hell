import { apart, distanceTo, linesApart } from "../../battle/room/lines";
import type { Line } from "../../battle/room/lines";
import type { GroundPoint } from "../road/ground";

export { apart, distanceTo };

/** What nobody walks through: a line on the ground, such as a body lying there, or a point for somebody standing, and how near its middle one may come, in metres. */
export interface Obstacle extends Line {
  readonly clear: number;
}

/** Corners to turn at lie this much further out than one may come near, and this many of them round either end of an obstacle. */
const PAST = 1.12;
const CORNERS = 8;
/** Whoever sets off from nearer to an obstacle than one may come, or ends there, may come this much of that near to it. */
const LEEWAY = 0.95;
/** Whoever is boxed in squeezes through: they keep these shares of the room one leaves, the first with which there is a way. */
const SQUEEZES = [1, 0.85, 0.7, 0.55] as const;

/** The places to pass on the shortest way from one place to another that goes through nothing, the last of them the goal; straight there where there is no such way. */
export function wayRound(from: GroundPoint, to: GroundPoint, obstacles: readonly Obstacle[]): readonly GroundPoint[] {
  for (const share of SQUEEZES) {
    const way = clearWay(from, to, obstacles.map((obstacle) => fenced({ ...obstacle, clear: share * Math.min(obstacle.clear, LEEWAY * distanceTo(obstacle, from), LEEWAY * distanceTo(obstacle, to)) })));
    if (way) return way;
  }
  return [to];
}

/** The shortest way that comes too near to nothing; null where there is none. */
function clearWay(from: GroundPoint, to: GroundPoint, around: readonly Fenced[]): readonly GroundPoint[] | null {
  const isClear = (a: GroundPoint, b: GroundPoint) => {
    const way = boundsOf(a, b, 0);
    return (obstacle: Fenced) => !overlap(way, obstacle.bounds) || linesApart({ from: a, to: b }, obstacle) >= obstacle.clear;
  };
  // Of all there is, only what turns out to be in the way is gone round: in a whole camp that is a thing or two.
  let inTheWay: readonly Fenced[] = [];
  let way: readonly GroundPoint[] | null = [to];
  for (;;) {
    const found = way;
    const corners = inTheWay.flatMap(cornersOf);
    // What is met on the way found, or, where there is none, what stands where one would turn.
    const more = around.filter((obstacle) => !inTheWay.includes(obstacle) && (found ? !found.every((place, index) => isClear(found[index - 1] ?? from, place)(obstacle)) : corners.some((corner) => distanceTo(obstacle, corner) < obstacle.clear)));
    if (more.length === 0) return found;
    inTheWay = [...inTheWay, ...more];
    const free = inTheWay.flatMap(cornersOf).filter((corner) => around.every((obstacle) => distanceTo(obstacle, corner) >= obstacle.clear));
    way = shortest(from, to, free, (a, b) => inTheWay.every(isClear(a, b)));
  }
}

/** How far something reaches on the ground along both axes. */
interface Bounds {
  readonly left: number;
  readonly right: number;
  readonly near: number;
  readonly far: number;
}

/** An obstacle with the bounds outside which nobody comes too near to it: most of all there is lies far off, which is seen from these at once. */
interface Fenced extends Obstacle {
  readonly bounds: Bounds;
}

const fenced = (obstacle: Obstacle): Fenced => ({ ...obstacle, bounds: boundsOf(obstacle.from, obstacle.to, obstacle.clear) });
const boundsOf = (a: GroundPoint, b: GroundPoint, more: number): Bounds => ({ left: Math.min(a.x, b.x) - more, right: Math.max(a.x, b.x) + more, near: Math.min(a.z, b.z) - more, far: Math.max(a.z, b.z) + more });
const overlap = (one: Bounds, other: Bounds): boolean => one.left < other.right && other.left < one.right && one.near < other.far && other.near < one.far;

/** Tries the most promising place first (A*). */
function shortest(from: GroundPoint, to: GroundPoint, corners: readonly GroundPoint[], isFree: (a: GroundPoint, b: GroundPoint) => boolean): readonly GroundPoint[] | null {
  const best = new Map<GroundPoint, { readonly gone: number; readonly after: GroundPoint | null }>([[from, { gone: 0, after: null }]]);
  const open = new Set<GroundPoint>([from]);
  while (open.size > 0) {
    const at = [...open].reduce((one, other) => (promise(other) < promise(one) ? other : one));
    if (at === to) return passed(best, to);
    open.delete(at);
    for (const next of [...corners, to]) {
      const gone = goneTo(at) + apart(at, next);
      if (gone >= goneTo(next) || !isFree(at, next)) continue;
      best.set(next, { gone, after: at });
      open.add(next);
    }
  }
  return null;

  function goneTo(place: GroundPoint): number {
    return best.get(place)?.gone ?? Infinity;
  }
  function promise(place: GroundPoint): number {
    return goneTo(place) + apart(place, to);
  }
}

function passed(best: ReadonlyMap<GroundPoint, { readonly after: GroundPoint | null }>, to: GroundPoint): readonly GroundPoint[] {
  const way: GroundPoint[] = [];
  for (let at: GroundPoint | null = to; at && best.get(at)?.after; at = best.get(at)?.after ?? null) way.unshift(at);
  return way;
}

function cornersOf({ from, to, clear }: Obstacle): readonly GroundPoint[] {
  const ends = apart(from, to) > 0 ? [from, to] : [from];
  return ends.flatMap((end) => Array.from({ length: CORNERS }, (_, index) => {
    const way = ((index + 0.5) / CORNERS) * 2 * Math.PI;
    return { x: end.x + Math.cos(way) * clear * PAST, z: end.z + Math.sin(way) * clear * PAST };
  }));
}
