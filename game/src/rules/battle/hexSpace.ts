import type { Board } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { covers, liesBetween } from "../../domain/battle/footprint";
import type { GridSpace, Walk, WalkLimits } from "../../domain/battle/ports/gridSpace";
import type { Point } from "../../domain/battle/point";
import { HexLattice } from "./hexLattice";

/** Scenery at least this tall, in metres, with heavy cover, hides what is behind it. */
const SIGHT_HEIGHT = 1.4;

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
  private readonly screens: readonly Footprint[];

  constructor(board: Pick<Board, "width" | "depth" | "obstacles">, size?: number) {
    this.lattice = new HexLattice(board, size);
    this.screens = board.obstacles.filter((obstacle) => obstacle.cover === "heavy" && obstacle.height >= SIGHT_HEIGHT).map((obstacle) => obstacle.footprint);
    this.open = new Uint8Array(this.lattice.count).fill(1);
    for (const { footing } of board.obstacles) {
      for (const hex of footing ? this.lattice.under(footing) : []) {
        const index = this.lattice.indexOf(hex);
        if (index !== null) this.open[index] = 0;
      }
    }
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
    // Whoever stands under a tree's crown sees out of it, and is seen.
    return !this.screens.some((screen) => liesBetween(screen, from, to) && !covers(screen, from) && !covers(screen, to));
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
        walks.push({ to: this.centreOf(index), steps: taken, route: this.routeTo(index, cameFrom) });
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

  private openNeighbours(index: number): number[] {
    const { lattice } = this;
    return lattice.neighboursOf(lattice.axialOf(index)).map((next) => lattice.indexOf(next)).filter((next): next is number => next !== null && this.open[next] === 1);
  }

  private centreOf(index: number): Point {
    return this.lattice.centreOf(this.lattice.axialOf(index));
  }

  private indexAt(at: Point): number | null {
    return this.lattice.indexOf(this.lattice.axialAt(at));
  }
}
