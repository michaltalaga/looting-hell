import type { Board } from "../../domain/battle/board";
import type { GridSpace, Walk, WalkLimits } from "../../domain/battle/ports/gridSpace";
import type { Area, Point } from "../../domain/battle/point";
import { contains } from "../../domain/battle/point";

const SQRT3 = Math.sqrt(3);
/** Metres from a hex's centre to each of its corners. */
export const HEX_SIZE = 0.95;
/** How near scenery that blocks movement may come to a hex's centre before the whole hex counts as under it, in metres: a fighter there would stand in it. */
const WALL_ROOM = 0.45;
/** Scenery at least this tall, in metres, with heavy cover, hides what is behind it. */
const SIGHT_HEIGHT = 1.4;
/** How finely a line of sight is checked for scenery, in metres. */
const SIGHT_STEP = 0.25;
/** The six neighbours of a hex, as steps of its axial coordinates. */
const DIRECTIONS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
] as const;
/** The corners of a pointy-topped hex, in sixths of a turn from straight across, starting a twelfth of a turn back. */
const CORNER_TURNS = [0, 1, 2, 3, 4, 5];
const CORNER_START = -Math.PI / 6;
const SIXTH = Math.PI / 3;

/** A hex by its axial coordinates: q across, r along the board. */
interface Axial {
  readonly q: number;
  readonly r: number;
}

/**
 * Pointy-topped hexes laid in rows across the board, centred on it. Scenery that blocks movement
 * blocks every hex it stands over; tall scenery with heavy cover blocks sight along the straight line
 * between two spots.
 */
export class HexSpace implements GridSpace {
  readonly cells: readonly Point[];
  private readonly size: number;
  private readonly columns: number;
  private readonly rows: number;
  private readonly origin: Point;
  /** 1 for each hex a fighter may stand on. */
  private readonly open: Uint8Array;
  private readonly screens: readonly Area[];

  constructor(board: Board, size = HEX_SIZE) {
    this.size = size;
    const across = SQRT3 * size;
    const along = 1.5 * size;
    this.columns = Math.max(1, Math.floor(board.width / across - 0.5));
    this.rows = Math.max(1, Math.floor((board.depth - 2 * size) / along) + 1);
    this.origin = { x: (board.width - (this.columns + 0.5) * across) / 2 + across / 2, z: (board.depth - (2 * size + (this.rows - 1) * along)) / 2 + size };
    const walls = board.obstacles.filter((obstacle) => obstacle.blocksMovement).map((obstacle) => obstacle.area);
    this.screens = board.obstacles.filter((obstacle) => obstacle.cover === "heavy" && obstacle.height >= SIGHT_HEIGHT).map((obstacle) => obstacle.area);
    this.open = new Uint8Array(this.columns * this.rows);
    const cells: Point[] = [];
    for (let index = 0; index < this.open.length; index += 1) {
      const centre = this.centreOf(index);
      if (walls.some((area) => distanceTo(area, centre) < WALL_ROOM)) continue;
      this.open[index] = 1;
      cells.push(centre);
    }
    this.cells = cells;
  }

  distance(from: Point, to: Point): number {
    const [first, second] = [this.axialAt(from), this.axialAt(to)];
    const dq = second.q - first.q;
    const dr = second.r - first.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  canStand(at: Point): boolean {
    const index = this.indexAt(at);
    return index !== null && this.open[index] === 1;
  }

  nearestOpen(at: Point): Point | null {
    const index = this.indexAt(at);
    if (index !== null && this.open[index] === 1) return this.centreOf(index);
    let nearest: Point | null = null;
    for (const cell of this.cells) if (!nearest || metres(at, cell) < metres(at, nearest)) nearest = cell;
    return nearest;
  }

  route(from: Point, to: Point): readonly Point[] | null {
    const goal = this.nearestOpen(to);
    if (!goal) return null;
    const walk = this.walksFrom(from, Infinity, { occupied: () => false, stopsAt: () => false }).find((each) => this.sameCell(each.to, goal));
    if (walk) return walk.route;
    return this.sameCell(from, goal) ? [goal] : null;
  }

  cellAt(at: Point): Point | null {
    const index = this.indexAt(at);
    return index === null ? null : this.centreOf(index);
  }

  sameCell(first: Point, second: Point): boolean {
    const [a, b] = [this.axialAt(first), this.axialAt(second)];
    return a.q === b.q && a.r === b.r;
  }

  outline(cell: Point): readonly Point[] {
    const centre = this.cellAt(cell) ?? cell;
    return CORNER_TURNS.map((turn) => ({ x: centre.x + this.size * Math.cos(CORNER_START + turn * SIXTH), z: centre.z + this.size * Math.sin(CORNER_START + turn * SIXTH) }));
  }

  neighbours(cell: Point): readonly Point[] {
    const index = this.indexAt(cell);
    return index === null ? [] : this.openNeighbours(index).map((next) => this.centreOf(next));
  }

  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[] {
    return this.walksFrom(from, steps, limits);
  }

  canSee(from: Point, to: Point): boolean {
    const count = Math.ceil(metres(from, to) / SIGHT_STEP);
    for (let step = 1; step < count; step += 1) {
      const share = step / count;
      const spot = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
      if (this.screens.some((area) => contains(area, spot))) return false;
    }
    return true;
  }

  /** Every open hex reachable from here within the steps, nearest first, each with its way (breadth first). */
  private walksFrom(from: Point, steps: number, limits: WalkLimits): Walk[] {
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

  private routeTo(index: number, cameFrom: ReadonlyMap<number, number>): Point[] {
    const route: Point[] = [];
    for (let at = index; cameFrom.get(at) !== -1; at = cameFrom.get(at) as number) route.push(this.centreOf(at));
    return route.reverse();
  }

  private openNeighbours(index: number): number[] {
    const { q, r } = this.axialOf(index);
    return DIRECTIONS.map(([dq, dr]) => this.indexOf({ q: q + dq, r: r + dr })).filter((next): next is number => next !== null && this.open[next] === 1);
  }

  private centreOf(index: number): Point {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    return { x: this.origin.x + SQRT3 * this.size * (column + (row & 1) / 2), z: this.origin.z + 1.5 * this.size * row };
  }

  private axialOf(index: number): Axial {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    return { q: column - (row - (row & 1)) / 2, r: row };
  }

  private indexOf({ q, r }: Axial): number | null {
    const column = q + (r - (r & 1)) / 2;
    if (column < 0 || r < 0 || column >= this.columns || r >= this.rows) return null;
    return r * this.columns + column;
  }

  private indexAt(at: Point): number | null {
    return this.indexOf(this.axialAt(at));
  }

  /** The hex holding a spot, off the grid or not: the spot in axial coordinates, rounded to the nearest hex. */
  private axialAt(at: Point): Axial {
    const x = at.x - this.origin.x;
    const z = at.z - this.origin.z;
    return rounded(((SQRT3 / 3) * x - z / 3) / this.size, ((2 / 3) * z) / this.size);
  }
}

/** The hex nearest to fractional axial coordinates (rounding in cube coordinates). */
function rounded(q: number, r: number): Axial {
  const s = -q - r;
  let [rq, rr] = [Math.round(q), Math.round(r)];
  const rs = Math.round(s);
  const [dq, dr, ds] = [Math.abs(rq - q), Math.abs(rr - r), Math.abs(rs - s)];
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 };
}

/** Metres from a spot to the nearest point of an area: 0 inside it. */
function distanceTo(area: Area, at: Point): number {
  const x = Math.max(area.x0 - at.x, 0, at.x - area.x1);
  const z = Math.max(area.z0 - at.z, 0, at.z - area.z1);
  return Math.hypot(x, z);
}

function metres(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.z - from.z);
}
