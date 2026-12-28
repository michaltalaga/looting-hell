import type { Point } from "../../domain/battle/point";
import type { Walk } from "../../domain/battle/ports/gridSpace";
import type { HexPlaces } from "./hexPlaces";

/** Marks a place no way has come to yet, and the one where all begin. */
const UNSEEN = -2;
const NOWHERE = -1;

/** What limits a way, as a walk's limits do (`WalkLimits`), but told of places by their numbers. */
export interface PlaceLimits {
  readonly occupied: (place: number) => boolean;
  readonly stopsAt: (place: number) => boolean;
}

/** The ways over the open places of a board, from each to those beside it: looked for from one place outwards, so the nearest are found first. */
export class HexWays {
  private readonly places: HexPlaces;
  /** The places one can step to from each, all in one row: those of a place begin at its own number in `begins`, and end where the next one's begin. A battle goes over them many thousands of times. */
  private readonly nextTo: Int32Array;
  private readonly begins: Int32Array;
  /** The places come to by a search, in their order: written anew by each. */
  private readonly queue: Int32Array;

  /** `tellNext` tells of each place one can step to from another. */
  constructor(places: HexPlaces, tellNext: (place: number, tell: (next: number) => void) => void) {
    this.places = places;
    this.begins = new Int32Array(places.count + 1);
    const all: number[] = [];
    const tell = (next: number) => void all.push(next);
    let last = -1;
    for (const place of places.all) {
      // Numbers that have no place have none next to them either.
      this.begins.fill(all.length, last + 1, place + 1);
      tellNext(place, tell);
      last = place;
    }
    this.begins.fill(all.length, last + 1);
    this.nextTo = Int32Array.from(all);
    this.queue = new Int32Array(places.count);
  }

  /** The places one can step to from this one. */
  from(place: number): readonly number[] {
    return [...this.nextTo.subarray(this.begins[place], this.begins[place + 1])];
  }

  /** The ways to all there is in at most so many steps, the nearest first. */
  reachable(start: number, steps: number, limits: PlaceLimits): readonly Walk[] {
    const walks: Walk[] = [];
    this.look(start, steps, limits, (place, taken, cameFrom) => {
      walks.push(new HexWalk(this.places, place, taken, cameFrom));
      return false;
    });
    return walks;
  }

  /** The first of those that will do, looked for no further than that. */
  nearest(start: number, limits: PlaceLimits, will: (place: number) => boolean): Walk | null {
    let found: Walk | null = null;
    this.look(start, Infinity, limits, (place, taken, cameFrom) => {
      if (will(place)) found = new HexWalk(this.places, place, taken, cameFrom);
      return found !== null;
    });
    return found;
  }

  /** Every place joined to these, going over none but those let in; the ones it starts from are among them. */
  joinedTo(from: readonly number[], letIn: (place: number) => boolean): readonly number[] {
    const joined = [...new Set(from)];
    const seen = new Uint8Array(this.places.count);
    for (const place of joined) seen[place] = 1;
    for (let head = 0; head < joined.length; head += 1) {
      const place = joined[head] as number;
      for (let at = this.begins[place] as number; at < (this.begins[place + 1] as number); at += 1) {
        const next = this.nextTo[at] as number;
        if (seen[next] === 1 || !letIn(next)) continue;
        seen[next] = 1;
        joined.push(next);
      }
    }
    return joined;
  }

  /** Comes to one place after another, the nearest first, until told that one is enough. What it tells of each is how many steps away it is, and which place each seen so far was come to from. */
  private look(start: number, steps: number, { occupied, stopsAt }: PlaceLimits, isEnough: (place: number, taken: number, cameFrom: ArrayLike<number>) => boolean): void {
    const { nextTo, begins, queue } = this;
    const cameFrom = new Int32Array(this.places.count).fill(UNSEEN);
    cameFrom[start] = NOWHERE;
    queue[0] = start;
    let found = 1;
    // Those found before `further` are as many steps away as `taken` says, those from there on one more.
    let taken = 0;
    let further = 1;
    for (let head = 0; head < found; head += 1) {
      if (head === further) {
        taken += 1;
        further = found;
      }
      const place = queue[head] as number;
      if (place !== start) {
        if (isEnough(place, taken, cameFrom)) return;
        if (stopsAt(place)) continue;
      }
      if (taken >= steps) continue;
      for (let at = begins[place] as number; at < (begins[place + 1] as number); at += 1) {
        const next = nextTo[at] as number;
        if (cameFrom[next] !== UNSEEN || occupied(next)) continue;
        cameFrom[next] = place;
        queue[found++] = next;
      }
    }
  }
}

/** A way as it was found. Which places it goes over is worked out only when asked for: on a large board there are thousands of walks, of which one is taken. */
class HexWalk implements Walk {
  readonly to: Point;
  readonly steps: number;
  private readonly places: HexPlaces;
  private readonly end: number;
  private readonly cameFrom: ArrayLike<number>;

  constructor(places: HexPlaces, end: number, steps: number, cameFrom: ArrayLike<number>) {
    this.to = places.centreOf(end);
    this.steps = steps;
    this.places = places;
    this.end = end;
    this.cameFrom = cameFrom;
  }

  /** The way back from its end to where it began, turned round: over each place's middle, and over the foot and the head of stairs. */
  get route(): readonly Point[] {
    const route: Point[] = [];
    for (let at = this.end, before = this.cameFrom[at] as number; before !== NOWHERE; at = before, before = this.cameFrom[at] as number) {
      route.push(this.places.centreOf(at));
      const over = this.places.joinsOf(before).find(({ to }) => to === at)?.over;
      if (over) route.push(over);
    }
    return route.reverse();
  }
}
