import type { GridSpace, Walk, WalkLimits, Whereabouts } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf, METRES_A_STEP, metresAcross, metresBetween } from "../../../domain/battle/point";
import type { Ground } from "../sightedSpace";
import { SightedSpace } from "../sightedSpace";
import { FinePlaces } from "./finePlaces";
import type { Along } from "./fineWays";
import { FineWays } from "./fineWays";
import { StraightWay } from "./straightWay";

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
  readonly metresAStep = METRES_A_STEP;
  readonly leastWalk = LEAST_WALK;
  private readonly places: FinePlaces;
  private readonly ways: FineWays;
  private readonly straight: StraightWay;
  private readonly walled: () => ReadonlySet<number>;
  private known: { readonly cells?: readonly Point[]; readonly closed?: readonly Point[] } = {};

  /** `cell`: how wide its cells are, in metres, where not as small as fighters need them. */
  constructor(board: Ground, cell?: number) {
    super(board);
    this.places = new FinePlaces(board, cell);
    this.ways = new FineWays(this.places, METRES_A_STEP);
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
    const metres = isLevel(from, to) ? metresAcross(from, to) : metresBetween(from, to);
    return Math.max(0, metres - BODY) / METRES_A_STEP;
  }

  within(at: Point, steps: number): readonly Point[] {
    return this.places.round(at, steps * METRES_A_STEP + BODY).map((place) => this.places.centreOf(place)).filter((cell) => this.distance(at, cell) <= steps);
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
    const place = this.places.at(cell);
    if (place === null) return [];
    const { count, to } = this.places.stepsFrom(place);
    return Array.from(to.subarray(0, count), (next) => this.places.centreOf(next));
  }

  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[] {
    const start = this.places.at(from);
    return start === null || steps < LEAST_WALK ? [] : this.ways.reachable(start, steps, limits, this.alongFrom(from, limits));
  }

  nearest(from: Point, limits: WalkLimits, will: (cell: Point) => boolean, lie?: Whereabouts): Walk | null {
    const start = this.places.at(from);
    // Where nothing there will do, the whole board would be looked through for it.
    if (start === null || (lie && !this.within(lie.at, lie.steps).some((cell) => will(cell) && !limits.occupied(cell)))) return null;
    return this.ways.nearest(start, limits, will, this.alongFrom(from, limits), lie && { ...lie, steps: lie.steps + BODY / METRES_A_STEP });
  }

  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[] {
    const starts = from.map((cell) => this.places.at(cell)).filter((place): place is number => place !== null && this.places.isOpen(place));
    return this.ways.joinedTo(starts, letIn).map((place) => this.places.centreOf(place));
  }

  stepsAlong(from: Point, way: readonly Point[]): number {
    return way.reduce((sum, spot, index) => sum + metresBetween(way[index - 1] ?? from, spot), 0) / METRES_A_STEP;
  }

  touches(one: Point, other: Point): boolean {
    return this.distance(one, other) <= 1 && !this.isWalledOff(one, other);
  }

  /** Whoever is next to an enemy already may go where they like: they are only held up by one they come up to. */
  holdsUp(enemy: Point, from: Point, cell: Point): boolean {
    return this.touches(enemy, cell) && !this.touches(enemy, from);
  }

  /** Straight ways from where somebody stands, which need not be the middle of a cell. */
  private alongFrom(from: Point, limits: WalkLimits): Along {
    return (places) => this.straight.along(from, places.slice(1).map((place) => ({ at: this.places.centreOf(place), isInLane: this.places.isInLane(place) })), limits);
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
