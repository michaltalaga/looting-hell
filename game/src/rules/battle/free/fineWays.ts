import type { Walk, WalkLimits, Whereabouts } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { metresAcross } from "../../../domain/battle/point";
import { A_HAIR } from "../../../domain/battle/storeys";
import type { FinePlaces } from "./finePlaces";

/** What a place that isn't come to yet is from the start. */
const NOT_YET = 0x7fffffff;
/** What a place is that somebody or something takes: nearer than any way to it. */
const TAKEN = -1;
/** What the place a search begins in was come to from. */
const NOWHERE = -1;
/** How long a way from cell to cell may come out beside how far it is at the least: steps are counted in whole units, the longest of them a little short. */
const AT_THE_LEAST = 0.98;

/** The way over these places, one after the other, from the one the search began in: as straight as it can be. */
export type Along = (places: readonly number[]) => readonly Point[];

/** What a search goes by: where it begins, how many units far it goes, where it notes which place each was come to from, and how many units it is from a spot at the least to what is looked for. */
interface Search {
  readonly from: number;
  readonly furthest: number;
  readonly limits: WalkLimits;
  readonly cameFrom: Int32Array;
  readonly leastTo: (spot: Point) => number;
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

/**
 * The ways over the open places of a board, from each to those near it: looked for from one place outwards, so the nearest are found first
 * (Dijkstra's search, with a heap of places for every distance), or toward where what is looked for lies, if that is known (A*).
 */
export class FineWays {
  private readonly places: FinePlaces;
  /** How many metres a step is. */
  private readonly step: number;
  /** How far each place is from where a search began, and which it was come to from: written anew by each search. */
  private readonly far: Int32Array;
  private readonly cameFrom: Int32Array;
  private readonly isDone: Uint8Array;

  constructor(places: FinePlaces, step: number) {
    this.places = places;
    this.step = step;
    this.far = new Int32Array(places.count);
    this.cameFrom = new Int32Array(places.count);
    this.isDone = new Uint8Array(places.count);
  }

  /** The ways to all there is in at most so many steps, the nearest first. */
  reachable(from: number, steps: number, limits: WalkLimits, along: Along): readonly Walk[] {
    const walks: Walk[] = [];
    const cameFrom = new Int32Array(this.places.count);
    this.look({ from, furthest: Math.floor((steps * this.step) / this.places.unit + A_HAIR), limits, cameFrom, leastTo: () => 0 }, (place, to, units) => {
      walks.push(new FoundWalk(to, this.stepsOf(units), () => along(placesTo(place, cameFrom))));
      return false;
    });
    return walks;
  }

  /** The first of those that will do, looked for no further than that. */
  nearest(from: number, limits: WalkLimits, will: (cell: Point) => boolean, along: Along, lie?: Whereabouts): Walk | null {
    let found: Walk | null = null;
    this.look({ from, furthest: NOT_YET - 1, limits, cameFrom: this.cameFrom, leastTo: lie ? this.leastTo(lie) : () => 0 }, (place, to, units) => {
      if (!will(to)) return false;
      const way = placesTo(place, this.cameFrom);
      found = new FoundWalk(to, this.stepsOf(units), () => along(way));
      return true;
    });
    return found;
  }

  /** Every place joined to these, going over none but those let in; the ones it starts from are among them. */
  joinedTo(from: readonly number[], letIn: (cell: Point) => boolean): readonly number[] {
    const joined = [...new Set(from)];
    const seen = new Uint8Array(this.places.count);
    for (const place of joined) seen[place] = 1;
    // A list goes on over what is added to it on the way.
    for (const place of joined) {
      const { count, to } = this.places.stepsFrom(place);
      for (let index = 0; index < count; index += 1) {
        const next = to[index] as number;
        if (seen[next] === 1 || !letIn(this.places.centreOf(next))) continue;
        seen[next] = 1;
        joined.push(next);
      }
    }
    return joined;
  }

  private stepsOf(units: number): number {
    return (units * this.places.unit) / this.step;
  }

  /** Tells of a spot how many units it is from there at the least to anything that lies there. */
  private leastTo({ at, steps }: Whereabouts): (spot: Point) => number {
    const within = steps * this.step;
    const share = AT_THE_LEAST / this.places.unit;
    return (spot) => Math.floor(Math.max(0, metresAcross(spot, at) - within) * share);
  }

  /** Comes to one place after another until told that one is enough, first to those from which the whole way may be the shortest. */
  private look({ from, furthest, limits, cameFrom, leastTo }: Search, isEnough: (place: number, at: Point, units: number) => boolean): void {
    const { places } = this;
    const far = this.far.fill(NOT_YET);
    const isDone = this.isDone.fill(0);
    const first = leastTo(places.centreOf(from));
    const heaps: number[][] = [];
    heaps[first] = [from];
    far[from] = 0;
    cameFrom[from] = NOWHERE;
    for (let whole = first; whole < heaps.length; whole += 1) {
      const heap = heaps[whole];
      if (!heap) continue;
      // More may be added to it on the way.
      for (let nth = 0; nth < heap.length; nth += 1) {
        const place = heap[nth] as number;
        if (isDone[place] === 1) continue;
        isDone[place] = 1;
        const units = far[place] as number;
        if (place !== from) {
          const at = places.centreOf(place);
          if (isEnough(place, at, units)) return;
          if (limits.stopsAt(at)) continue;
        }
        const steps = places.stepsFrom(place);
        for (let index = 0; index < steps.count; index += 1) {
          const next = steps.to[index] as number;
          const there = units + (steps.units[index] as number);
          const before = far[next] as number;
          if (there > furthest || there >= before) continue;
          const at = places.centreOf(next);
          // Asked of each place once, as it is first come to.
          if (before === NOT_YET && limits.occupied(at)) {
            far[next] = TAKEN;
            continue;
          }
          far[next] = there;
          cameFrom[next] = place;
          (heaps[there + leastTo(at)] ??= []).push(next);
        }
      }
    }
  }
}

/** The places a way goes over, from the one the search began in to this. */
function placesTo(place: number, cameFrom: Int32Array): readonly number[] {
  const way: number[] = [];
  for (let at = place; at !== NOWHERE; at = cameFrom[at] as number) way.push(at);
  return way.reverse();
}
