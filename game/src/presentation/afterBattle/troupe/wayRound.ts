import type { GroundPoint } from "../../camp/road/ground";

/** What nobody walks through: a line on the ground, such as a body lying there, or a point for somebody standing, and how near its middle one may come, in metres. */
export interface Obstacle {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly clear: number;
}

/** Corners to turn at lie this much further out than one may come near, and this many of them round either end of an obstacle. */
const PAST = 1.12;
const CORNERS = 8;
/** Whoever sets off from nearer to an obstacle than one may come, or ends there, may come this much of that near to it. */
const LEEWAY = 0.95;

/** The places to pass on the shortest way from one place to another that goes through nothing, the last of them the goal; straight there where there is no such way. */
export function wayRound(from: GroundPoint, to: GroundPoint, obstacles: readonly Obstacle[]): readonly GroundPoint[] {
  const around = obstacles.map((obstacle) => ({ ...obstacle, clear: Math.min(obstacle.clear, LEEWAY * distanceTo(obstacle, from), LEEWAY * distanceTo(obstacle, to)) }));
  const isFree = (a: GroundPoint, b: GroundPoint) => around.every((obstacle) => between(a, b, obstacle) >= obstacle.clear);
  if (isFree(from, to)) return [to];
  const corners = around.flatMap(cornersOf).filter((corner) => around.every((obstacle) => distanceTo(obstacle, corner) >= obstacle.clear));
  return shortest(from, to, corners, isFree) ?? [to];
}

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

export const apart = (a: GroundPoint, b: GroundPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

/** How far a place is from an obstacle's line. */
export function distanceTo({ from, to }: Pick<Obstacle, "from" | "to">, place: GroundPoint): number {
  const long = apart(from, to) ** 2;
  const share = long === 0 ? 0 : Math.min(1, Math.max(0, ((place.x - from.x) * (to.x - from.x) + (place.z - from.z) * (to.z - from.z)) / long));
  return Math.hypot(place.x - from.x - (to.x - from.x) * share, place.z - from.z - (to.z - from.z) * share);
}

/** How near a straight walk comes to an obstacle's line. */
function between(a: GroundPoint, b: GroundPoint, line: Pick<Obstacle, "from" | "to">): number {
  if (cross(a, b, line.from) * cross(a, b, line.to) < 0 && cross(line.from, line.to, a) * cross(line.from, line.to, b) < 0) return 0;
  const walk = { from: a, to: b };
  return Math.min(distanceTo(line, a), distanceTo(line, b), distanceTo(walk, line.from), distanceTo(walk, line.to));
}

/** Which side of a line a place is on. */
const cross = (a: GroundPoint, b: GroundPoint, place: GroundPoint): number => (b.x - a.x) * (place.z - a.z) - (b.z - a.z) * (place.x - a.x);
