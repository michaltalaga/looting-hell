import type { GridSpace, Walk, WalkLimits } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf, metresBetween } from "../../../domain/battle/point";
import { HEX_ACROSS } from "../hexLattice";
import type { Ground } from "../sightedSpace";
import { SightedSpace } from "../sightedSpace";
import { FinePlaces } from "./finePlaces";
import { StraightWay } from "./straightWay";
import { waysOut } from "./waysOut";

/** How long a step is, in metres: as from one hex to the next, so every number of the rules means the same on both. */
export const STEP = HEX_ACROSS;
/** How near to each other two people stand at the nearest, from middle to middle, in metres. */
const ELBOW_ROOM = 1;
/** How near to the middle of something that lies there somebody stands in it, in metres. */
const IN_THINGS = 0.45;
/** How far from their middle somebody's own body goes, in metres: a reach begins at its edge. */
const BODY = 0.3;
/** How much higher one of two people may stand, in metres, for it to make no difference to what is between them, as on stairs: whoever stands further up or down is on another floor. */
const WITHIN_ARMS_REACH = 1.3;
/** The shortest walk worth ordering, in steps. */
const LEAST_WALK = 0.5;

/**
 * A board as fighters go about it who may stand anywhere: its cells are so small that nobody notices them, a fighter takes many of
 * them, and all distances are in metres, told in steps. So what stands on it may stand anywhere and be of any shape.
 */
export class FreeSpace extends SightedSpace implements GridSpace {
  readonly isSeamless = true;
  readonly metresAStep = STEP;
  readonly leastWalk = LEAST_WALK;
  private readonly places: FinePlaces;
  private readonly straight: StraightWay;
  private readonly walled: () => ReadonlySet<number>;
  private known: { readonly cells?: readonly Point[]; readonly closed?: readonly Point[] } = {};

  /** `cell`: how wide its cells are, in metres, where not as small as fighters need them. */
  constructor(board: Ground, cell?: number) {
    super(board);
    this.places = new FinePlaces(board, cell);
    this.straight = new StraightWay(board.obstacles);
    // Of a house's walls over and under the ground, half is in the air beside it, or in the earth.
    this.walled = () => new Set(board.obstacles.flatMap(({ wall, footing }) => (wall && footing && heightOf(footing.at) !== 0 ? this.places.under(footing) : [])));
  }

  get cells(): readonly Point[] {
    const cells = this.known.cells ?? this.places.all(true).map((place) => this.places.centreOf(place));
    this.known = { ...this.known, cells };
    return cells;
  }

  get closed(): readonly Point[] {
    const walled = this.known.closed ? new Set() : this.walled();
    const closed = this.known.closed ?? this.places.all(false).filter((place) => !walled.has(place)).map((place) => this.places.centreOf(place));
    this.known = { ...this.known, closed };
    return closed;
  }

  distance(from: Point, to: Point): number {
    const metres = isLevel(from, to) ? Math.hypot(from.x - to.x, from.z - to.z) : metresBetween(from, to);
    return Math.max(0, metres - BODY) / STEP;
  }

  within(at: Point, steps: number): readonly Point[] {
    return this.places.round(at, steps * STEP + BODY).map((place) => this.places.centreOf(place)).filter((cell) => this.distance(at, cell) <= steps);
  }

  cellAt(at: Point): Point | null {
    const place = this.places.at(at);
    return place === null ? null : this.places.centreOf(place);
  }

  isOpen(at: Point): boolean {
    const place = this.places.at(at);
    return place !== null && this.places.isOpen(place);
  }

  sameCell(first: Point, second: Point): boolean {
    return isNear(first, second, ELBOW_ROOM) && this.places.at(first) === this.places.at(second);
  }

  crowds(one: Point, other: Point): boolean {
    return isNear(one, other, ELBOW_ROOM);
  }

  treadsOn(at: Point, lying: Point): boolean {
    return isNear(at, lying, IN_THINGS);
  }

  crowding(spots: readonly Point[]): (cell: Point) => boolean {
    return (cell) => spots.some((spot) => this.crowds(spot, cell));
  }

  lyingAt(spots: readonly Point[]): (cell: Point) => boolean {
    return (cell) => spots.some((spot) => this.treadsOn(cell, spot));
  }

  isAtStairs(at: Point): boolean {
    const { landings } = this.places;
    if (landings.length === 0) return false;
    const place = this.places.at(at);
    return (place !== null && this.places.isOnStairs(place)) || landings.some((landing) => isNear(landing, at, ELBOW_ROOM));
  }

  outline(cell: Point): readonly Point[] {
    const place = this.places.at(cell);
    return place === null ? [] : this.places.cornersOf(place);
  }

  neighbours(cell: Point): readonly Point[] {
    const next: Point[] = [];
    const place = this.places.at(cell);
    if (place !== null) this.places.eachStep(place, (to) => next.push(this.places.centreOf(to)));
    return next;
  }

  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[] {
    return steps < LEAST_WALK ? [] : this.waysFrom(from, steps, limits);
  }

  nearest(from: Point, limits: WalkLimits, will: (cell: Point) => boolean): Walk | null {
    const last = this.waysFrom(from, Infinity, limits, will).at(-1);
    return last && will(last.to) ? last : null;
  }

  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[] {
    const seen = new Uint8Array(this.places.count);
    const joined: number[] = [];
    const add = (place: number) => {
      seen[place] = 1;
      joined.push(place);
    };
    for (const cell of from) {
      const place = this.places.at(cell);
      if (place !== null && seen[place] === 0 && this.places.isOpen(place)) add(place);
    }
    // A list goes on over what is added to it on the way.
    for (const place of joined) {
      this.places.eachStep(place, (to) => {
        if (seen[to] === 0 && letIn(this.places.centreOf(to))) add(to);
      });
    }
    return joined.map((place) => this.places.centreOf(place));
  }

  stepsAlong(from: Point, way: readonly Point[]): number {
    return way.reduce((sum, spot, index) => sum + metresBetween(way[index - 1] ?? from, spot), 0) / STEP;
  }

  touches(one: Point, other: Point): boolean {
    return this.distance(one, other) <= 1 && !this.isWalledOff(one, other);
  }

  private waysFrom(from: Point, steps: number, limits: WalkLimits, endsAt?: (cell: Point) => boolean): readonly Walk[] {
    const start = this.places.at(from);
    if (start === null) return [];
    // From where they stand, which need not be the middle of a cell.
    const along = (places: readonly number[]) => this.straight.along(from, places.slice(1).map((place) => ({ at: this.places.centreOf(place), isInLane: this.places.isInLane(place) })), limits);
    return waysOut(this.places, { from: start, metres: steps * STEP, limits, step: STEP, along, ...(endsAt ? { endsAt } : {}) });
  }

  /** Whoever is next to an enemy already may go where they like: they are only held up by one they come up to. */
  holdsUp(enemy: Point, from: Point, cell: Point): boolean {
    return this.touches(enemy, cell) && !this.touches(enemy, from);
  }
}

/** Whether two spots are on one floor, or no further apart on stairs. */
const isLevel = (one: Point, other: Point): boolean => Math.abs(heightOf(one) - heightOf(other)) < WITHIN_ARMS_REACH;

/** Whether two spots of one floor are nearer to each other than this many metres. */
function isNear(one: Point, other: Point, metres: number): boolean {
  if (!isLevel(one, other)) return false;
  const [x, z] = [one.x - other.x, one.z - other.z];
  return x * x + z * z < metres * metres;
}
