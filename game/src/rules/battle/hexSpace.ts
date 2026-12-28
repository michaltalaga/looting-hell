import type { GridSpace, Walk, WalkLimits } from "../../domain/battle/ports/gridSpace";
import type { Point } from "../../domain/battle/point";
import { heightOf } from "../../domain/battle/point";
import { floorUnder } from "../../domain/battle/storeys";
import { HexGround, stepOver } from "./hexGround";
import type { HexLattice } from "./hexLattice";
import { HEX_ACROSS, SIDES } from "./hexLattice";
import { HexPlaces } from "./hexPlaces";
import { HexWays } from "./hexWays";
import type { Ground } from "./sightedSpace";
import { SightedSpace } from "./sightedSpace";

/**
 * The hexes of a board as a battle is fought on them, on every storey of its houses. Scenery that blocks movement closes every hex it
 * stands on; tall scenery with heavy cover blocks sight along the straight line between two spots.
 */
export class HexSpace extends SightedSpace implements GridSpace {
  readonly cells: readonly Point[];
  readonly closed: readonly Point[];
  readonly isSeamless = false;
  readonly metresAStep: number;
  readonly leastWalk = 1;
  private readonly lattice: HexLattice;
  private readonly places: HexPlaces;
  /** 1 for each place a fighter may stand on. */
  private readonly open: Uint8Array;
  /** 1 for each step from a place over one of its sides (`stepOver`) that would go into the end or the corner of something. */
  private readonly barred: Uint8Array;
  private readonly ways: HexWays;
  /** The places behind each answer of `holding`, 1 for each held: a search asks those by their numbers, not by their middles one by one. */
  private readonly held = new WeakMap<(cell: Point) => boolean, Uint8Array>();

  /** `ground` is given by whoever makes many grids of one size, so that each needn't work out its hexes anew, or wants hexes of another size. */
  constructor(board: Ground, ground = new HexGround(board)) {
    super(board);
    this.metresAStep = ground.across;
    this.lattice = ground.lattice;
    this.places = new HexPlaces(ground, board);
    this.open = new Uint8Array(this.places.count);
    for (const place of this.places.all) this.open[place] = 1;
    this.barred = new Uint8Array(this.places.count * SIDES);
    /** The places that only a house's walls close over and under the ground: half of each is in the air beside the house, or in the earth. */
    const walled = new Set<number>();
    for (const { footing, wall } of board.obstacles) {
      const storey = footing && this.places.storeyOf(footing);
      if (!footing || storey === null) continue;
      const { closed, barred } = ground.takenBy(footing);
      for (const hex of closed) this.open[storey + hex] = 0;
      for (const step of barred) this.barred[stepOver(storey, 0) + step] = 1;
      if (wall && storey > 0) { for (const hex of closed) walled.add(storey + hex); }
    }
    this.ways = new HexWays(this.places, (place, tell) => this.tellNext(place, tell));
    this.cells = this.places.all.filter((place) => this.open[place] === 1).map((place) => this.places.centreOf(place));
    this.closed = this.places.all.filter((place) => this.open[place] === 0 && !walled.has(place)).map((place) => this.places.centreOf(place));
  }

  distance(from: Point, to: Point): number {
    const [first, second] = [this.lattice.axialAt(from), this.lattice.axialAt(to)];
    const dq = second.q - first.q;
    const dr = second.r - first.r;
    // From one floor to the next it is as far as the storey is high, however near they lie over each other.
    return Math.max((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2, Math.round(Math.abs(heightOf(to) - heightOf(from)) / HEX_ACROSS));
  }

  within(at: Point, steps: number): readonly Point[] {
    return this.cells.filter((cell) => this.distance(at, cell) <= steps);
  }

  cellAt(at: Point): Point | null {
    const index = this.places.at(at);
    return index === null ? null : this.places.centreOf(index);
  }

  isOpen(at: Point): boolean {
    const index = this.places.at(at);
    return index !== null && this.open[index] === 1;
  }

  sameCell(first: Point, second: Point): boolean {
    const [a, b] = [this.lattice.axialAt(first), this.lattice.axialAt(second)];
    return a.q === b.q && a.r === b.r && (heightOf(first) === heightOf(second) || this.places.at(first) === this.places.at(second));
  }

  /** A hex has room for one. */
  crowds(one: Point, other: Point): boolean {
    return this.sameCell(one, other);
  }

  treadsOn(at: Point, lying: Point): boolean {
    return this.sameCell(at, lying);
  }

  crowding(spots: readonly Point[]): (cell: Point) => boolean {
    return this.holding(spots);
  }

  lyingAt(spots: readonly Point[]): (cell: Point) => boolean {
    return this.holding(spots);
  }

  isAtStairs(at: Point): boolean {
    return [at, ...this.neighbours(at)].some((one) => floorUnder(one) === null);
  }

  outline(cell: Point): readonly Point[] {
    const index = this.places.at(cell);
    return index === null ? this.lattice.cornersOf(this.lattice.axialAt(cell)) : this.places.cornersOf(index);
  }

  neighbours(cell: Point): readonly Point[] {
    const index = this.places.at(cell);
    const next = index === null ? this.places.roundSpot(cell).filter((place) => this.open[place] === 1) : this.ways.from(index);
    return next.map((place) => this.places.centreOf(place));
  }

  stepsAlong(_from: Point, way: readonly Point[]): number {
    return way.length;
  }

  touches(one: Point, other: Point): boolean {
    return this.distance(one, other) <= 1 && !this.isWalledOff(one, other);
  }

  /** Whoever comes next to an enemy stops there, one they were next to before as well. */
  holdsUp(enemy: Point, _from: Point, cell: Point): boolean {
    return this.touches(enemy, cell);
  }

  reachable(from: Point, steps: number, { occupied, stopsAt }: WalkLimits): readonly Walk[] {
    const start = this.places.at(from);
    return start === null ? [] : this.ways.reachable(start, steps, { occupied: this.byPlace(occupied), stopsAt: this.byPlace(stopsAt) });
  }

  nearest(from: Point, { occupied, stopsAt }: WalkLimits, will: (cell: Point) => boolean): Walk | null {
    const start = this.places.at(from);
    return start === null ? null : this.ways.nearest(start, { occupied: this.byPlace(occupied), stopsAt: this.byPlace(stopsAt) }, this.byPlace(will));
  }

  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[] {
    const starts = from.map((cell) => this.places.at(cell)).filter((index): index is number => index !== null && this.open[index] === 1);
    return this.ways.joinedTo(starts, this.byPlace(letIn)).map((index) => this.places.centreOf(index));
  }

  /** Tells of a cell whether any of these spots lies in it. */
  private holding(spots: readonly Point[]): (cell: Point) => boolean {
    const held = new Uint8Array(this.places.count);
    for (const spot of spots) {
      const place = this.places.at(spot);
      if (place !== null) held[place] = 1;
    }
    const isHeld = (cell: Point) => {
      const place = this.places.at(cell);
      return place === null ? spots.some((spot) => this.sameCell(spot, cell)) : held[place] === 1;
    };
    this.held.set(isHeld, held);
    return isHeld;
  }

  /** The same question about a cell, asked by the number of its place. */
  private byPlace(asks: (cell: Point) => boolean): (place: number) => boolean {
    const held = this.held.get(asks);
    return held ? (place) => held[place] === 1 : (place) => asks(this.places.centreOf(place));
  }

  /** Tells of the open places one can step to from another, on its own floor and by stairs. Whoever is in a closed one, as in the thick of a hedge, gets out over any side. */
  private tellNext(place: number, tell: (next: number) => void): void {
    const isClosed = this.open[place] === 0;
    for (let side = 0; side < SIDES; side += 1) {
      const next = this.places.over(place, side);
      if (next !== null && this.open[next] === 1 && (isClosed || this.barred[stepOver(place, side)] === 0)) tell(next);
    }
    for (const { to } of this.places.joinsOf(place)) if (this.open[to] === 1) tell(to);
  }
}
