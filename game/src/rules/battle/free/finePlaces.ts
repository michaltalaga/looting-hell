import type { Footprint } from "../../../domain/battle/footprint";
import { distanceTo, distanceToWay } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { atHeight, heightOf, metresBetween } from "../../../domain/battle/point";
import type { Level } from "../../../domain/battle/storeys";
import { A_HAIR, floorHeight, levelOf } from "../../../domain/battle/storeys";
import { FIGHTER_ROOM } from "../hexLattice";
import type { Ground } from "../sightedSpace";
import { FineLattice } from "./fineLattice";
import type { Lane } from "./lanes";
import { doorwayLane, spotIn, spotNear, stairsLane } from "./lanes";

/** From how far away one steps onto the end of a lane from the cells round it, in metres: far enough that there is always one, whichever way it is turned, and not as far as through a wall. */
const ONTO_A_LANE = 0.75;
/** Ground that nobody can get to from anywhere else counts as closed unless there is more of it than this, in square metres: the gap between a wall and a few barrels. */
const TOO_SMALL_TO_MISS = 4;

/** Ways are counted in whole units, so many to a cell, so that the nearest places can be taken in turn off a heap for each distance. */
const UNITS_A_CELL = 5;

/** A step from a cell to one near it: how many cells to the right and up the board, how many units long it is, and the cells between the two, which must be free as well. */
interface Stride {
  readonly right: number;
  readonly up: number;
  readonly units: number;
  readonly between: readonly (readonly [number, number])[];
}

/** The steps there are: straight, over a corner, and as a knight goes in chess. So ways come out nearly as long as they would be on open ground. */
const STRIDES: readonly Stride[] = [1, -1].flatMap((way): readonly Stride[] => [
  { right: way, up: 0, units: UNITS_A_CELL, between: [] },
  { right: 0, up: way, units: UNITS_A_CELL, between: [] },
  ...[1, -1].flatMap((up): readonly Stride[] => [
    { right: way, up, units: 7, between: [] },
    { right: 2 * way, up, units: 11, between: [[way, 0], [way, up]] },
    { right: way, up: 2 * up, units: 11, between: [[0, up], [way, up]] },
  ]),
]);
/** Marks a cell whose free steps have been looked for, beside a bit for each of them. */
const LOOKED = 1 << STRIDES.length;
const ALL_STRIDES = LOOKED - 1;

/** The steps from a place: how many there are, where each leads, and how many units long it is. */
export interface Steps {
  readonly count: number;
  readonly to: Int32Array;
  readonly units: Int32Array;
}

/** A spot of a lane, which is a place of its own. */
interface LaneSpot {
  readonly lane: Lane;
  readonly at: Point;
}

/** The step onto a lane, along it or off it, and how many units long it is. */
interface Join {
  readonly to: number;
  readonly units: number;
}

/**
 * The places of a board where fighters go anywhere, and a number for each: the small cells of the ground, those of the houses' other
 * floors, storey by storey, and then the spots of the lanes through doorways and up stairs.
 */
export class FinePlaces {
  /** How many numbers there are; not every one of them has a place. */
  readonly count: number;
  /** How many metres a unit is that ways are counted in. */
  readonly unit: number;
  private readonly lattice: FineLattice;
  private readonly levels: readonly Level[];
  private readonly lanes: readonly Lane[];
  private readonly laneSpots: readonly LaneSpot[];
  /** The number of each lane's first spot. */
  private readonly firstSpots: ReadonlyMap<Lane, number>;
  /** The lane that each cell has given way to. */
  private readonly laneOver: ReadonlyMap<number, Lane>;
  /** 1 for each number that has a place, and for each place somebody may stand in. */
  private readonly there: Uint8Array;
  private readonly open: Uint8Array;
  /** How much each step adds to a cell's number, how many units long it is, and what those between are. */
  private readonly strides: { readonly by: Int32Array; readonly units: Int32Array; readonly over: readonly (readonly number[])[] };
  /** The steps that are free from each cell, a bit for each, found once as they are first asked for. */
  private readonly free: Int32Array;
  /** The steps onto the lanes and along them, by the place they lead from. */
  private readonly joins = new Map<number, Join[]>();
  /** The answer of `stepsFrom`, written anew each time. */
  private readonly steps: { count: number; readonly to: Int32Array; readonly units: Int32Array };
  /** The middle of each place, worked out once as it is first asked for. */
  private readonly centres: Point[] = [];

  constructor(board: Ground, cell?: number) {
    const { obstacles, floors = [], stairs = [] } = board;
    const footings = obstacles.flatMap(({ footing }) => footing ?? []);
    this.lattice = new FineLattice(board, cell);
    this.unit = this.lattice.cell / UNITS_A_CELL;
    const { columns } = this.lattice;
    this.strides = {
      by: Int32Array.from(STRIDES, ({ right, up }) => up * columns + right),
      units: Int32Array.from(STRIDES, ({ units }) => units),
      over: STRIDES.map(({ between }) => between.map(([aside, ahead]) => ahead * columns + aside)),
    };
    this.levels = [...new Set([0, ...floors.map(({ at }) => levelOf(at))])];
    const isWide = ({ spots }: Lane) => spots.every((spot) => !footings.some((footing) => levelOf(footing.at) === levelOf(spot) && distanceTo(footing, spot) < FIGHTER_ROOM));
    this.lanes = [...stairs.map(stairsLane), ...obstacles.filter(({ wall }) => wall?.kind === "door").map(doorwayLane).filter(isWide)];
    this.laneSpots = this.lanes.flatMap((lane) => lane.spots.map((at) => ({ lane, at })));
    const onFloors = this.levels.length * this.lattice.count;
    this.firstSpots = new Map(this.lanes.map((lane, index) => [lane, onFloors + this.lanes.slice(0, index).reduce((sum, { spots }) => sum + spots.length, 0)]));
    this.count = onFloors + this.laneSpots.length;
    this.laneOver = new Map(this.lanes.flatMap((lane) => lane.own.flatMap((own) => this.on(own).map((number) => [number, lane] as const))));
    this.there = this.thereOn(floors);
    this.open = this.there.slice();
    this.free = new Int32Array(this.count);
    for (const footing of footings) for (const index of this.under(footing)) this.open[index] = 0;
    this.joinLanes(footings);
    this.closePockets();
    const most = STRIDES.length + Math.max(0, ...[...this.joins.values()].map((joins) => joins.length));
    this.steps = { count: 0, to: new Int32Array(most), units: new Int32Array(most) };
  }

  /** The place a spot is in, or null where there is none. Beside a lane that has the middle of its cell, that is the nearest place of the lane. */
  at(spot: Point): number | null {
    for (const lane of this.lanes) {
      const index = spotIn(lane, spot);
      if (index !== null) return (this.firstSpots.get(lane) as number) + index;
    }
    const cell = this.lattice.indexAt(spot);
    const number = cell === null ? null : this.onLevel(cell, levelOf(spot));
    if (number === null || this.there[number] === 1) return number;
    const lane = this.laneOver.get(number);
    const index = lane ? spotNear(lane, spot) : null;
    return lane && index !== null ? (this.firstSpots.get(lane) as number) + index : null;
  }

  centreOf(number: number): Point {
    return this.centres[number] ??= this.spotBy(number)?.at ?? atHeight(this.lattice.centreOf(number % this.lattice.count), floorHeight(this.levelBy(number)));
  }

  /** The corners of a place, on stairs as high as these are there. */
  cornersOf(number: number): readonly Point[] {
    const spot = this.spotBy(number);
    if (!spot) return this.lattice.cornersOf(number % this.lattice.count).map((corner) => atHeight(corner, floorHeight(this.levelBy(number))));
    const half = this.lattice.cell / 2;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x = 0, z = 0]) => ({ x: spot.at.x + x, z: spot.at.z + z }));
    return corners.map((corner) => atHeight(corner, spot.lane.heightAt(corner)));
  }

  isOpen(number: number): boolean {
    return this.open[number] === 1;
  }

  /** The numbers of all places, those somebody may stand in or the others. */
  all(isOpen: boolean): readonly number[] {
    const wanted = isOpen ? 1 : 0;
    const found: number[] = [];
    for (let number = 0; number < this.count; number += 1) if (this.there[number] === 1 && this.open[number] === wanted) found.push(number);
    return found;
  }

  /** The numbers of all open places near a spot, on whichever storey: none further from it over the board than this, in metres. */
  round(spot: Point, metres: number): readonly number[] {
    const at = { x: spot.x, z: spot.z };
    const cells = this.lattice.within(metres, { at, width: 0, depth: 0, turn: 0 });
    const numbers = this.levels.flatMap((_, storey) => cells.map((cell) => storey * this.lattice.count + cell));
    const spots = this.laneSpots.flatMap((lane, index) => (metresBetween(at, { x: lane.at.x, z: lane.at.z }) <= metres ? [this.levels.length * this.lattice.count + index] : []));
    return [...numbers, ...spots].filter((number) => this.open[number] === 1);
  }

  /** Whether a place is a spot of a lane, which nobody comes past but along it. */
  isInLane(number: number): boolean {
    return number >= this.levels.length * this.lattice.count;
  }

  /** The ends of all stairs, where they lead out onto a floor. */
  get landings(): readonly Point[] {
    return this.lanes.filter(({ isStairs }) => isStairs).flatMap(({ spots }) => [spots[0] as Point, spots.at(-1) as Point]);
  }

  /** Whether a place is on stairs, or in line with them right before or beyond them. */
  isOnStairs(number: number): boolean {
    return this.spotBy(number)?.lane.isStairs ?? false;
  }

  /** The steps to every open place near this one. There is one answer, written over by the next, as a search asks this many thousands of times. */
  stepsFrom(from: number): Steps {
    const { steps, strides } = this;
    steps.count = 0;
    const joins = this.joins.get(from);
    if (joins) { for (const { to, units } of joins) if (this.open[to] === 1) this.addStep(to, units); }
    if (this.isInLane(from)) return steps;
    for (let left = (this.free[from] || this.freeFrom(from)) & ALL_STRIDES; left !== 0; left &= left - 1) {
      const stride = Math.clz32(1) - Math.clz32(left & -left);
      this.addStep(from + (strides.by[stride] as number), strides.units[stride] as number);
    }
    return steps;
  }

  /** The numbers of the cells on whose middle nobody could stand for this. */
  under(footing: Footprint): readonly number[] {
    return this.lattice.within(FIGHTER_ROOM, footing).flatMap((cell) => this.onLevel(cell, levelOf(footing.at)) ?? []);
  }

  private addStep(to: number, units: number): void {
    this.steps.to[this.steps.count] = to;
    this.steps.units[this.steps.count] = units;
    this.steps.count += 1;
  }

  /** Which steps from a cell to one near it are free. */
  private freeFrom(from: number): number {
    const { columns, rows, count } = this.lattice;
    const [column, row] = [from % count % columns, Math.floor((from % count) / columns)];
    const isOnBoard = ({ right, up }: Stride) => column + right >= 0 && column + right < columns && row + up >= 0 && row + up < rows;
    const isFree = (cell: number) => this.open[cell] === 1;
    const { by, over } = this.strides;
    const isClear = (index: number) => isFree(from + (by[index] as number)) && (over[index] ?? []).every((between) => isFree(from + between));
    const free = STRIDES.reduce((bits, stride, index) => (isOnBoard(stride) && isClear(index) ? bits | (1 << index) : bits), LOOKED);
    this.free[from] = free;
    return free;
  }

  /** All of the ground, and of the other storeys what lies on a floor there; but no cells where the lanes have their own. */
  private thereOn(floors: readonly Footprint[]): Uint8Array {
    const there = new Uint8Array(this.count).fill(1, 0, this.lattice.count).fill(1, this.levels.length * this.lattice.count);
    for (const floor of floors.filter(({ at }) => levelOf(at) !== 0)) for (const number of this.on(floor)) there[number] = 1;
    for (const number of this.laneOver.keys()) there[number] = 0;
    return there;
  }

  /** The numbers of the cells whose middle lies on this, on its storey. */
  private on(ground: Footprint): readonly number[] {
    return this.lattice.within(A_HAIR, ground).flatMap((cell) => this.onLevel(cell, levelOf(ground.at)) ?? []);
  }

  /** Joins the spots of each lane to each other, and those on a floor to the cells round them, but none past a corner that somebody would brush against. */
  private joinLanes(footings: readonly Footprint[]): void {
    for (const lane of this.lanes) {
      const first = this.firstSpots.get(lane) as number;
      lane.spots.forEach((spot, index) => {
        const next = lane.spots[index + 1];
        if (next) this.join(first + index, first + index + 1, spot, next);
        if (lane.isStairs && heightOf(spot) !== floorHeight(levelOf(spot))) return;
        const near = footings.filter((footing) => levelOf(footing.at) === levelOf(spot) && distanceTo(footing, spot) < ONTO_A_LANE + FIGHTER_ROOM);
        const isClear = (to: Point) => near.every((footing) => distanceToWay(footing, spot, to) >= Math.min(FIGHTER_ROOM, distanceTo(footing, spot)) - A_HAIR);
        for (const cell of this.lattice.within(ONTO_A_LANE, { at: spot, width: 0, depth: 0, turn: 0 })) {
          const number = this.onLevel(cell, levelOf(spot));
          if (number !== null && this.open[number] === 1 && isClear(this.centreOf(number))) this.join(first + index, number, spot, this.centreOf(number));
        }
      });
    }
  }

  private join(one: number, other: number, from: Point, to: Point): void {
    const units = Math.ceil(metresBetween(from, to) / this.unit - A_HAIR);
    for (const [start, end] of [[one, other], [other, one]] as const) this.joins.set(start, [...(this.joins.get(start) ?? []), { to: end, units }]);
  }

  /** Closes every small patch that can't be got to from the ground round it. */
  private closePockets(): void {
    const most = TOO_SMALL_TO_MISS / this.lattice.cell ** 2;
    const seen = new Uint8Array(this.count);
    for (let start = 0; start < this.count; start += 1) {
      if (this.open[start] === 0 || seen[start] === 1) continue;
      const patch = this.patchRound(start, seen);
      if (patch.length < most) { for (const place of patch) this.open[place] = 0; }
    }
  }

  /** All open places joined to this one, each noted as seen. */
  private patchRound(start: number, seen: Uint8Array): readonly number[] {
    const { columns, count } = this.lattice;
    const patch = [start];
    seen[start] = 1;
    const add = (place: number) => {
      if (this.open[place] !== 1 || seen[place] === 1) return;
      seen[place] = 1;
      patch.push(place);
    };
    // A list goes on over what is added to it on the way.
    for (const place of patch) {
      for (const { to } of this.joins.get(place) ?? []) add(to);
      if (this.isInLane(place)) continue;
      const cell = place % count;
      if (cell % columns > 0) add(place - 1);
      if (cell % columns < columns - 1) add(place + 1);
      if (cell >= columns) add(place - columns);
      if (cell < count - columns) add(place + columns);
    }
    return patch;
  }

  private spotBy(number: number): LaneSpot | undefined {
    return this.laneSpots[number - this.levels.length * this.lattice.count];
  }

  private onLevel(cell: number, level: Level): number | null {
    const storey = this.levels.indexOf(level);
    return storey < 0 ? null : storey * this.lattice.count + cell;
  }

  private levelBy(number: number): Level {
    return this.levels[Math.floor(number / this.lattice.count)] ?? 0;
  }
}
