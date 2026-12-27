import type { Board, DoorId } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { passesWithin } from "../../domain/battle/footprint";
import type { GridSpace, Walk, WalkLimits } from "../../domain/battle/ports/gridSpace";
import type { Point } from "../../domain/battle/point";
import type { Axial } from "./hexLattice";
import { HexLattice } from "./hexLattice";
import { Sightlines } from "./sightlines";

/** A step from one hex to the next comes no nearer than this to something standing between them, in metres: turned sideways, a fighter just gets by. */
const PAST_THINGS = 0.2;

/**
 * The hexes of a board as a battle is fought on them. Scenery that blocks movement closes every hex it
 * stands on; tall scenery with heavy cover blocks sight along the straight line between two spots.
 */
export class HexSpace implements GridSpace {
  readonly cells: readonly Point[];
  readonly closed: readonly Point[];
  private readonly lattice: HexLattice;
  /** 1 for each hex a fighter may stand on. */
  private readonly open: Uint8Array;
  /** The steps from a hex to the next, both open, that would go into the end or the corner of something standing between them, as `<from> <to>`. */
  private readonly barred: ReadonlySet<string>;
  /** The hexes one can step to from each, found once for each as it is first asked for. */
  private readonly nextTo = new Map<number, readonly number[]>();
  private readonly board: Pick<Board, "obstacles">;
  /** What is hidden from where while no door is open. */
  private readonly sightlines: Sightlines;
  /** The grid as it was last asked for with some doors open, which it is until one moves. */
  private lastOpen: { readonly doors: string; readonly space: GridSpace } | null = null;

  constructor(board: Pick<Board, "width" | "depth" | "obstacles">, size?: number) {
    this.lattice = new HexLattice(board, size);
    this.board = board;
    this.sightlines = new Sightlines(board, []);
    this.open = new Uint8Array(this.lattice.count).fill(1);
    const footings = board.obstacles.flatMap(({ footing }) => footing ?? []);
    for (const index of footings.flatMap((footing) => this.lattice.under(footing)).map((hex) => this.lattice.indexOf(hex))) if (index !== null) this.open[index] = 0;
    this.barred = new Set(footings.flatMap((footing) => this.stepsInto(footing)));
    const every = Array.from(this.open, (isOpen, index) => ({ isOpen: isOpen === 1, centre: this.centreOf(index) }));
    this.cells = every.filter(({ isOpen }) => isOpen).map(({ centre }) => centre);
    this.closed = every.filter(({ isOpen }) => !isOpen).map(({ centre }) => centre);
  }

  distance(from: Point, to: Point): number {
    const [first, second] = [this.lattice.axialAt(from), this.lattice.axialAt(to)];
    const dq = second.q - first.q;
    const dr = second.r - first.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  cellAt(at: Point): Point | null {
    const index = this.indexAt(at);
    return index === null ? null : this.centreOf(index);
  }

  isOpen(at: Point): boolean {
    const index = this.indexAt(at);
    return index !== null && this.open[index] === 1;
  }

  sameCell(first: Point, second: Point): boolean {
    const [a, b] = [this.lattice.axialAt(first), this.lattice.axialAt(second)];
    return a.q === b.q && a.r === b.r;
  }

  outline(cell: Point): readonly Point[] {
    return this.lattice.cornersOf(this.lattice.axialAt(cell));
  }

  neighbours(cell: Point): readonly Point[] {
    const index = this.indexAt(cell);
    return index === null ? [] : this.openNeighbours(index).map((next) => this.centreOf(next));
  }

  canSee(from: Point, to: Point): boolean {
    return this.sightlines.canSee(from, to);
  }

  touches(one: Point, other: Point): boolean {
    return this.distance(one, other) <= 1 && !this.sightlines.isWalledOff(one, other);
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
    const start = this.indexAt(from);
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
          to: this.centreOf(index),
          steps: taken,
          get route() {
            return way();
          },
        });
        if (limits.stopsAt(this.centreOf(index))) continue;
      }
      if (taken >= steps) continue;
      for (const next of this.openNeighbours(index)) {
        if (cameFrom.has(next) || limits.occupied(this.centreOf(next))) continue;
        cameFrom.set(next, index);
        stepsTo.set(next, taken + 1);
        queue.push(next);
      }
    }
    return walks;
  }

  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[] {
    const joined = new Set(from.map((cell) => this.indexAt(cell)).filter((index): index is number => index !== null && this.open[index] === 1));
    // A set goes on over what is added to it on the way.
    for (const index of joined) {
      for (const next of this.openNeighbours(index)) {
        if (!joined.has(next) && letIn(this.centreOf(next))) joined.add(next);
      }
    }
    return [...joined].map((index) => this.centreOf(index));
  }

  private routeTo(index: number, cameFrom: ReadonlyMap<number, number>): Point[] {
    const route: Point[] = [];
    for (let at = index; cameFrom.get(at) !== -1; at = cameFrom.get(at) as number) route.push(this.centreOf(at));
    return route.reverse();
  }

  private openNeighbours(index: number): readonly number[] {
    const known = this.nextTo.get(index);
    if (known) return known;
    const next = this.openAround(this.lattice.axialOf(index)).filter((other) => !this.barred.has(`${index} ${other}`));
    this.nextTo.set(index, next);
    return next;
  }

  private openAround(hex: Axial): number[] {
    return this.lattice.neighboursOf(hex).map((next) => this.lattice.indexOf(next)).filter((next): next is number => next !== null && this.open[next] === 1);
  }

  private stepsInto(footing: Footprint): readonly string[] {
    const beside = this.lattice.beside(footing).map((hex) => this.lattice.indexOf(hex)).filter((index): index is number => index !== null && this.open[index] === 1);
    return beside.flatMap((from) => this.openAround(this.lattice.axialOf(from)).filter((to) => passesWithin(footing, this.centreOf(from), this.centreOf(to), PAST_THINGS)).flatMap((to) => [`${from} ${to}`, `${to} ${from}`]));
  }

  private centreOf(index: number): Point {
    return this.lattice.centreOf(this.lattice.axialOf(index));
  }

  private indexAt(at: Point): number | null {
    return this.lattice.indexOf(this.lattice.axialAt(at));
  }
}
