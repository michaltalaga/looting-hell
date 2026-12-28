import type { Board, DoorId } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { passesWithin } from "../../domain/battle/footprint";
import type { GridSpace, Walk, WalkLimits } from "../../domain/battle/ports/gridSpace";
import type { Point } from "../../domain/battle/point";
import { heightOf } from "../../domain/battle/point";
import { floorUnder } from "../../domain/battle/storeys";
import { HEX_ACROSS, HexLattice } from "./hexLattice";
import type { Join, Storeys } from "./hexPlaces";
import { HexPlaces } from "./hexPlaces";
import { Sightlines } from "./sightlines";

/** A step from one hex to the next comes no nearer than this to something standing between them, in metres: turned sideways, a fighter just gets by. */
const PAST_THINGS = 0.2;

/**
 * The hexes of a board as a battle is fought on them, on every storey of its houses. Scenery that blocks movement closes every hex it
 * stands on; tall scenery with heavy cover blocks sight along the straight line between two spots.
 */
export class HexSpace implements GridSpace {
  readonly cells: readonly Point[];
  readonly closed: readonly Point[];
  readonly leastWalk = 1;
  private readonly lattice: HexLattice;
  private readonly places: HexPlaces;
  /** 1 for each place a fighter may stand on. */
  private readonly open: Uint8Array;
  /** The steps from a place to the next, both open, that would go into the end or the corner of something standing between them, as `<from> <to>`. */
  private readonly barred: ReadonlySet<string>;
  /** The places one can step to from each, found once for each as it is first asked for. */
  private readonly nextTo = new Map<number, readonly Join[]>();
  private readonly board: Pick<Board, "obstacles"> & Storeys;
  /** What is hidden from where while no door is open. */
  private readonly sightlines: Sightlines;
  /** The grid as it was last asked for with some doors open, which it is until one moves. */
  private lastOpen: { readonly doors: string; readonly space: GridSpace } | null = null;

  constructor(board: Pick<Board, "width" | "depth" | "obstacles"> & Storeys, size?: number) {
    this.lattice = new HexLattice(board, size);
    this.places = new HexPlaces(this.lattice, board);
    this.board = board;
    this.sightlines = new Sightlines(board, []);
    this.open = new Uint8Array(this.places.count);
    for (const index of this.places.all) this.open[index] = 1;
    const footings = board.obstacles.flatMap(({ footing }) => footing ?? []);
    for (const footing of footings) for (const index of this.under(footing)) this.open[index] = 0;
    this.barred = new Set(footings.flatMap((footing) => this.stepsInto(footing)));
    this.cells = this.places.all.filter((index) => this.open[index] === 1).map((index) => this.places.centreOf(index));
    const walled = this.underUpperWalls();
    this.closed = this.places.all.filter((index) => this.open[index] === 0 && !walled.has(index)).map((index) => this.places.centreOf(index));
  }

  distance(from: Point, to: Point): number {
    const [first, second] = [this.lattice.axialAt(from), this.lattice.axialAt(to)];
    const dq = second.q - first.q;
    const dr = second.r - first.r;
    // From one floor to the next it is as far as the storey is high, however near they lie over each other.
    return Math.max((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2, Math.round(Math.abs(heightOf(to) - heightOf(from)) / HEX_ACROSS));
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

  isAtStairs(at: Point): boolean {
    return [at, ...this.neighbours(at)].some((one) => floorUnder(one) === null);
  }

  outline(cell: Point): readonly Point[] {
    const index = this.places.at(cell);
    return index === null ? this.lattice.cornersOf(this.lattice.axialAt(cell)) : this.places.cornersOf(index);
  }

  neighbours(cell: Point): readonly Point[] {
    const index = this.places.at(cell);
    const next = index === null ? this.places.roundSpot(cell).filter((place) => this.open[place] === 1) : this.openNeighbours(index).map(({ to }) => to);
    return next.map((place) => this.places.centreOf(place));
  }

  stepsAlong(_from: Point, way: readonly Point[]): number {
    return way.length;
  }

  canSee(from: Point, to: Point): boolean {
    return this.sightlines.canSee(from, to);
  }

  touches(one: Point, other: Point): boolean {
    return this.distance(one, other) <= 1 && !this.sightlines.isWalledOff(one, other);
  }

  /** Whoever comes next to an enemy stops there, one they were next to before as well. */
  holdsUp(enemy: Point, _from: Point, cell: Point): boolean {
    return this.touches(enemy, cell);
  }

  withOpen(doors: readonly DoorId[]): GridSpace {
    const named = doors.join(" ");
    if (this.lastOpen?.doors !== named) {
      // The same grid in all but what hides what, as a door bars nobody's way.
      const space = Object.assign(Object.create(this) as HexSpace, { sightlines: new Sightlines(this.board, doors) });
      this.lastOpen = { doors: named, space };
    }
    return this.lastOpen.space;
  }

  /** The hexes nearest first, each with its way (breadth first). */
  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[] {
    const start = this.places.at(from);
    if (start === null) return [];
    const cameFrom = new Map<number, number>([[start, -1]]);
    const stepsTo = new Map<number, number>([[start, 0]]);
    const queue = [start];
    const walks: Walk[] = [];
    for (let head = 0; head < queue.length; head += 1) {
      const index = queue[head] as number;
      const taken = stepsTo.get(index) as number;
      if (index !== start) {
        const way = () => this.routeTo(index, cameFrom);
        // Worked out only when asked for: on a large board there are thousands of walks, of which one is taken.
        walks.push({
          to: this.places.centreOf(index),
          steps: taken,
          get route() {
            return way();
          },
        });
        if (limits.stopsAt(this.places.centreOf(index))) continue;
      }
      if (taken >= steps) continue;
      for (const { to: next } of this.openNeighbours(index)) {
        if (cameFrom.has(next) || limits.occupied(this.places.centreOf(next))) continue;
        cameFrom.set(next, index);
        stepsTo.set(next, taken + 1);
        queue.push(next);
      }
    }
    return walks;
  }

  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[] {
    const joined = new Set(from.map((cell) => this.places.at(cell)).filter((index): index is number => index !== null && this.open[index] === 1));
    // A set goes on over what is added to it on the way.
    for (const index of joined) {
      for (const { to } of this.openNeighbours(index)) {
        if (!joined.has(to) && letIn(this.places.centreOf(to))) joined.add(to);
      }
    }
    return [...joined].map((index) => this.places.centreOf(index));
  }

  /** The places that something closes, standing on them. */
  private under(footing: Footprint): readonly number[] {
    return this.places.onStoreyOf(footing, this.lattice.under(footing));
  }

  /** The places over and under the ground that a house's walls run through: half of each is in the air beside the house, or in the earth. */
  private underUpperWalls(): ReadonlySet<number> {
    return new Set(this.board.obstacles.flatMap(({ wall, footing }) => (wall && footing && heightOf(footing.at) !== 0 ? this.under(footing) : [])));
  }

  /** The way back from a place to where its walk began, turned round: over each place's middle, and over the foot and the head of stairs. */
  private routeTo(index: number, cameFrom: ReadonlyMap<number, number>): Point[] {
    const route: Point[] = [];
    for (let at = index, before = cameFrom.get(at) as number; before !== -1; at = before, before = cameFrom.get(at) as number) {
      route.push(this.places.centreOf(at));
      const over = this.places.joinsOf(before).find(({ to }) => to === at)?.over;
      if (over) route.push(over);
    }
    return route.reverse();
  }

  private openNeighbours(index: number): readonly Join[] {
    const known = this.nextTo.get(index);
    if (known) return known;
    const beside = this.openAround(index).filter((other) => !this.barred.has(`${index} ${other}`)).map((to) => ({ to, over: null }));
    const next = [...beside, ...this.places.joinsOf(index).filter(({ to }) => this.open[to] === 1)];
    this.nextTo.set(index, next);
    return next;
  }

  private openAround(index: number): number[] {
    return this.places.around(index).filter((next) => this.open[next] === 1);
  }

  private stepsInto(footing: Footprint): readonly string[] {
    const beside = this.places.onStoreyOf(footing, this.lattice.beside(footing)).filter((index) => this.open[index] === 1);
    return beside.flatMap((from) => this.openAround(from).filter((to) => passesWithin(footing, this.places.centreOf(from), this.places.centreOf(to), PAST_THINGS)).flatMap((to) => [`${from} ${to}`, `${to} ${from}`]));
  }
}
