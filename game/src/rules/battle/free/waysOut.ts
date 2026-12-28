import type { Walk, WalkLimits } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { A_HAIR } from "../../../domain/battle/storeys";
import type { FinePlaces } from "./finePlaces";

/** What a place that isn't come to yet is from the start. */
const NOT_YET = 0x7fffffff;
/** What a place is that somebody or something takes: nearer than any way to it. */
const TAKEN = -1;

/** What a search for ways needs beside the places: where it begins, and how far it goes, in metres. */
export interface Search {
  readonly from: number;
  readonly metres: number;
  readonly limits: WalkLimits;
  /** Whether a place is one that was looked for, so that the search ends there; none: it goes on to the last. */
  readonly endsAt?: (cell: Point) => boolean;
  /** How many metres a step is. */
  readonly step: number;
  /** The way over these places, one after the other, from the one the search began in: as straight as it can be. */
  readonly along: (places: readonly number[]) => readonly Point[];
}

/** A way that a search has found. Where it leads over is worked out only when asked for: there are thousands, of which one is taken. */
class FoundWalk implements Walk {
  readonly to: Point;
  readonly steps: number;
  private readonly routeOf: () => readonly Point[];

  constructor(to: Point, steps: number, routeOf: () => readonly Point[]) {
    this.to = to;
    this.steps = steps;
    this.routeOf = routeOf;
  }

  get route(): readonly Point[] {
    return this.routeOf();
  }
}

/** The ways to every place that can be got to from one, the nearest first (Dijkstra's search, with a heap of places for every distance). */
export function waysOut(places: FinePlaces, { from, metres, limits, endsAt, step, along }: Search): readonly Walk[] {
  const furthest = metres === Infinity ? NOT_YET - 1 : Math.floor(metres / places.unit + A_HAIR);
  const far = new Int32Array(places.count).fill(NOT_YET);
  const cameFrom = new Int32Array(places.count).fill(-1);
  const isDone = new Uint8Array(places.count);
  const wayTo = (place: number): readonly Point[] => {
    const way: number[] = [];
    for (let at = place; at !== -1; at = cameFrom[at] as number) way.push(at);
    return along(way.reverse());
  };
  const heaps: number[][] = [[from]];
  far[from] = 0;
  const walks: Walk[] = [];
  for (let units = 0; units < heaps.length; units += 1) {
    for (const place of heaps[units] ?? []) {
      if (isDone[place] === 1) continue;
      isDone[place] = 1;
      if (place !== from) {
        const to = places.centreOf(place);
        walks.push(new FoundWalk(to, (units * places.unit) / step, () => wayTo(place)));
        if (endsAt?.(to)) return walks;
        if (limits.stopsAt(to)) continue;
      }
      places.eachStep(place, (next, length) => {
        const there = units + length;
        if (there > furthest || there >= (far[next] as number)) return;
        // Asked of each place once, as it is first come to.
        if (far[next] === NOT_YET && limits.occupied(places.centreOf(next))) {
          far[next] = TAKEN;
          return;
        }
        far[next] = there;
        cameFrom[next] = place;
        (heaps[there] ??= []).push(next);
      });
    }
  }
  return walks;
}
