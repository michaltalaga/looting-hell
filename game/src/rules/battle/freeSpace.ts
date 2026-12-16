import type { Board, Obstacle } from "../../domain/battle/board";
import type { BattleSpace } from "../../domain/battle/ports/battleSpace";
import type { Point } from "../../domain/battle/point";
import { MinHeap } from "./minHeap";

/** Metres per side of a square the way-finding grid is made of. */
const CELL = 0.5;
/** Room a fighter needs from walls and edges, in metres. */
const FIGHTER_RADIUS = 0.35;
/** How finely a straight walk is checked for walls, as a share of a cell. */
const LINE_CHECK_STEP = CELL / 2;
/** Cost of a diagonal step on the grid, against 1 for a straight one. */
const DIAGONAL_COST = Math.SQRT2;
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * Free movement measured like a tape measure, in metres. Fighters walk round whatever blocks
 * movement: ways are found on a fine grid, then straightened.
 */
export class FreeSpace implements BattleSpace {
  private readonly width: number;
  private readonly depth: number;
  private readonly walls: readonly Obstacle[];
  private readonly columns: number;
  private readonly rows: number;
  /** 1 for each grid cell whose centre a fighter can't stand on. */
  private readonly blocked: Uint8Array;

  constructor(board: Board) {
    this.width = board.width;
    this.depth = board.depth;
    this.walls = board.obstacles.filter((obstacle) => obstacle.blocksMovement);
    this.columns = Math.max(1, Math.ceil(board.width / CELL));
    this.rows = Math.max(1, Math.ceil(board.depth / CELL));
    this.blocked = new Uint8Array(this.columns * this.rows);
    for (let cell = 0; cell < this.blocked.length; cell += 1) this.blocked[cell] = this.canStand(this.centreOf(cell)) ? 0 : 1;
  }

  distance(from: Point, to: Point): number {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  canStand(at: Point): boolean {
    if (at.x < FIGHTER_RADIUS || at.z < FIGHTER_RADIUS || at.x > this.width - FIGHTER_RADIUS || at.z > this.depth - FIGHTER_RADIUS) return false;
    return !this.walls.some(({ area }) => at.x > area.x0 - FIGHTER_RADIUS && at.x < area.x1 + FIGHTER_RADIUS && at.z > area.z0 - FIGHTER_RADIUS && at.z < area.z1 + FIGHTER_RADIUS);
  }

  nearestOpen(at: Point): Point | null {
    if (this.canStand(at)) return at;
    const start = this.cellAt(at);
    const [column, row] = [start % this.columns, Math.floor(start / this.columns)];
    for (let ring = 1; ring < Math.max(this.columns, this.rows); ring += 1) {
      let best: Point | null = null;
      for (let dz = -ring; dz <= ring; dz += 1) {
        for (let dx = -ring; dx <= ring; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const cell = this.cellIndex(column + dx, row + dz);
          if (cell === null || this.blocked[cell]) continue;
          const centre = this.centreOf(cell);
          if (!best || this.distance(at, centre) < this.distance(at, best)) best = centre;
        }
      }
      if (best) return best;
    }
    return null;
  }

  route(from: Point, to: Point): readonly Point[] | null {
    const goal = this.nearestOpen(to);
    const start = this.nearestOpen(from);
    if (!goal || !start) return null;
    if (this.lineIsOpen(from, goal)) return [goal];
    const cells = this.findCells(this.cellAt(start), this.cellAt(goal));
    if (!cells) return null;
    return this.straightened(from, [...cells.slice(1, -1).map((cell) => this.centreOf(cell)), goal]);
  }

  /** The grid's way between two cells, both ends included (A* search), or null when there is none. */
  private findCells(start: number, goal: number): number[] | null {
    const cost = new Float64Array(this.blocked.length).fill(Infinity);
    const cameFrom = new Int32Array(this.blocked.length).fill(-1);
    const done = new Uint8Array(this.blocked.length);
    const open = new MinHeap();
    cost[start] = 0;
    open.push(start, this.estimate(start, goal));
    while (open.size > 0) {
      const cell = open.pop();
      if (cell === goal) return this.cellsBack(cameFrom, goal);
      if (done[cell]) continue;
      done[cell] = 1;
      const column = cell % this.columns;
      const row = Math.floor(cell / this.columns);
      for (const [dx, dz] of NEIGHBOURS) {
        const next = this.cellIndex(column + dx, row + dz);
        // The goal's cell may count as blocked although the goal itself, off its centre, is open.
        if (next === null || (this.blocked[next] && next !== goal) || done[next]) continue;
        // A diagonal step may not cut a corner.
        if (dx !== 0 && dz !== 0 && (this.isBlockedAt(column + dx, row) || this.isBlockedAt(column, row + dz))) continue;
        const stepCost = (cost[cell] as number) + (dx !== 0 && dz !== 0 ? DIAGONAL_COST : 1);
        if (stepCost >= (cost[next] as number)) continue;
        cost[next] = stepCost;
        cameFrom[next] = cell;
        open.push(next, stepCost + this.estimate(next, goal));
      }
    }
    return null;
  }

  private cellsBack(cameFrom: Int32Array, goal: number): number[] {
    const cells = [goal];
    for (let cell = cameFrom[goal] as number; cell !== -1; cell = cameFrom[cell] as number) cells.push(cell);
    return cells.reverse();
  }

  /** The grid distance between two cells, never more than the true cost (octile distance). */
  private estimate(from: number, to: number): number {
    const dx = Math.abs((from % this.columns) - (to % this.columns));
    const dz = Math.abs(Math.floor(from / this.columns) - Math.floor(to / this.columns));
    return Math.max(dx, dz) + (DIAGONAL_COST - 1) * Math.min(dx, dz);
  }

  /** Drops every spot that can be skipped by walking straight past it. */
  private straightened(from: Point, spots: readonly Point[]): Point[] {
    const kept: Point[] = [];
    let anchor = from;
    let index = 0;
    while (index < spots.length) {
      let furthest = index;
      while (furthest + 1 < spots.length && this.lineIsOpen(anchor, spots[furthest + 1] as Point)) furthest += 1;
      anchor = spots[furthest] as Point;
      kept.push(anchor);
      index = furthest + 1;
    }
    return kept;
  }

  private lineIsOpen(from: Point, to: Point): boolean {
    const steps = Math.ceil(this.distance(from, to) / LINE_CHECK_STEP);
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      if (this.blocked[this.cellAt({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share })]) return false;
    }
    return true;
  }

  private cellAt(at: Point): number {
    const column = Math.min(this.columns - 1, Math.max(0, Math.floor(at.x / CELL)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.floor(at.z / CELL)));
    return row * this.columns + column;
  }

  private cellIndex(column: number, row: number): number | null {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return null;
    return row * this.columns + column;
  }

  private isBlockedAt(column: number, row: number): boolean {
    const cell = this.cellIndex(column, row);
    return cell === null || this.blocked[cell] === 1;
  }

  private centreOf(cell: number): Point {
    return { x: ((cell % this.columns) + 0.5) * CELL, z: (Math.floor(cell / this.columns) + 0.5) * CELL };
  }
}
