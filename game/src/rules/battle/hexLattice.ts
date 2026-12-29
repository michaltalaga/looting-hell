import type { Footprint } from "../../domain/battle/footprint";
import { distanceTo, seenFrom, spotOf } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { METRES_A_STEP } from "../../domain/battle/point";
import type { FieldRoom, FieldSize } from "../../domain/model/battlefield";

const SQRT3 = Math.sqrt(3);
/** How far apart the middles of two neighbouring hexes lie, in metres: people in thick clothes stand about half a metre apart, as neighbours in a crowd do, and a swing still misses the friend beside. */
export const HEX_ACROSS = METRES_A_STEP;
/** Metres from a hex's centre to each of its corners. */
export const HEX_SIZE = HEX_ACROSS / SQRT3;
/** How near what stands on the board may come to a hex's centre before the whole hex counts as taken, in metres: about as far as a fighter standing there reaches. */
export const FIGHTER_ROOM = 0.35;
/** How much nearer than that it has to come, in metres: sizes are round numbers, so many a thing ends right there, and rounding would close such a hex in one place and leave it open in another. */
const A_HAIR = 1e-6;
/** How much ground is left beyond the outermost hexes on each side of a board made for a number of them, in metres. */
const RIM = 0.3;
/** How far beside the middle of a hex's side a doorway may lie and still count as in it, in metres. */
const IN_THE_MIDDLE = 0.05;
/** The neighbours of a hex over each of its sides, as steps of its axial coordinates: the one across from a side comes half of them later. */
const DIRECTIONS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
] as const;
export const SIDES = DIRECTIONS.length;
/** The corners of a pointy-topped hex, in sixths of a turn from straight across, starting a twelfth of a turn back. */
const CORNER_TURNS = [0, 1, 2, 3, 4, 5];
const CORNER_START = -Math.PI / 6;
const SIXTH = Math.PI / 3;

/** A hex by its axial coordinates: q across, r along the board. */
export interface Axial {
  readonly q: number;
  readonly r: number;
}

/** Where the hexes of a board lie: pointy-topped, in rows across the board, centred on it. They go on past its edges, and those on it are numbered row by row. */
export class HexLattice {
  /** How many hexes there are on the board. */
  readonly count: number;
  private readonly size: number;
  private readonly columns: number;
  private readonly rows: number;
  private readonly origin: Point;

  constructor(board: { readonly width: number; readonly depth: number }, size = HEX_SIZE) {
    this.size = size;
    const across = SQRT3 * size;
    const along = 1.5 * size;
    this.columns = Math.max(1, Math.floor(board.width / across - 0.5));
    this.rows = Math.max(1, Math.floor((board.depth - 2 * size) / along) + 1);
    this.origin = { x: (board.width - (this.columns + 0.5) * across) / 2 + across / 2, z: (board.depth - (2 * size + (this.rows - 1) * along)) / 2 + size };
    this.count = this.columns * this.rows;
  }

  centreOf({ q, r }: Axial): Point {
    return { x: this.origin.x + SQRT3 * this.size * (q + r / 2), z: this.origin.z + 1.5 * this.size * r };
  }

  /** The hex holding a spot, off the board or not: the spot in axial coordinates, rounded to the nearest hex. */
  axialAt(at: Point): Axial {
    const x = at.x - this.origin.x;
    const z = at.z - this.origin.z;
    return rounded(((SQRT3 / 3) * x - z / 3) / this.size, ((2 / 3) * z) / this.size);
  }

  axialOf(index: number): Axial {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    return { q: column - (row - (row & 1)) / 2, r: row };
  }

  /** The number of a hex on the board, or null past its edges. */
  indexOf({ q, r }: Axial): number | null {
    const column = q + (r - (r & 1)) / 2;
    if (column < 0 || r < 0 || column >= this.columns || r >= this.rows) return null;
    return r * this.columns + column;
  }

  /** The hexes over the sides of one, in the order of its sides. */
  neighboursOf({ q, r }: Axial): readonly Axial[] {
    return DIRECTIONS.map(([dq, dr]) => ({ q: q + dq, r: r + dr }));
  }

  cornersOf(hex: Axial): readonly Point[] {
    const centre = this.centreOf(hex);
    return CORNER_TURNS.map((turn) => ({ x: centre.x + this.size * Math.cos(CORNER_START + turn * SIXTH), z: centre.z + this.size * Math.sin(CORNER_START + turn * SIXTH) }));
  }

  /** The hexes that something standing on this ground takes, off the board or not: nobody can stand in the middle of them any more. */
  under(footing: Footprint): readonly Axial[] {
    return this.within(FIGHTER_ROOM, footing);
  }

  /** The hexes so near to something standing on this ground that a step from one of them to the next may go over it, off the board or not. */
  beside(footing: Footprint): readonly Axial[] {
    return this.within(SQRT3 * this.size, footing);
  }

  /** Whether an opening in a wall leads from one hex straight to the next: it lies in the middle of the side the two share, and along it. */
  joinsAt(opening: Footprint): boolean {
    const [inner, outer] = [spotOf(opening, 0, -this.size / 2), spotOf(opening, 0, this.size / 2)].map((spot) => this.centreOf(this.axialAt(spot))) as [Point, Point];
    const across = Math.hypot(outer.x - inner.x, outer.z - inner.z);
    const off = Math.hypot((inner.x + outer.x) / 2 - opening.at.x, (inner.z + outer.z) / 2 - opening.at.z);
    // Both hexes lie straight ahead of it, one to each side.
    const aside = Math.abs(seenFrom(opening, outer).x);
    return across > 0 && off < IN_THE_MIDDLE && aside < IN_THE_MIDDLE;
  }

  /** The hexes whose centre lies within this many metres of the ground something stands on. */
  private within(metres: number, footing: Footprint): readonly Axial[] {
    const middle = this.axialAt(footing.at);
    // Each step from hex to hex goes at least the distance of two rows.
    const reach = Math.ceil((Math.hypot(footing.width, footing.depth) / 2 + metres) / (1.5 * this.size)) + 1;
    const steps = Array.from({ length: 2 * reach + 1 }, (_, step) => step - reach);
    return steps.flatMap((dq) => steps.map((dr) => ({ q: middle.q + dq, r: middle.r + dr }))).filter((hex) => distanceTo(footing, this.centreOf(hex)) < metres - A_HAIR);
  }
}

/** The ground a board needs to hold this many hexes and no more: `across` in each row, and `along` rows. */
export function roomForHexes({ across, along }: Pick<FieldSize, "across" | "along">, size = HEX_SIZE): FieldRoom {
  return { width: SQRT3 * size * (across + 0.5) + 2 * RIM, depth: 2 * size + 1.5 * size * (along - 1) + 2 * RIM };
}

/** The hex nearest to fractional axial coordinates (rounding in cube coordinates). Asked for many thousands of times a battle, so it makes nothing but its answer. */
function rounded(q: number, r: number): Axial {
  const s = -q - r;
  const rq = Math.round(q);
  const rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) return { q: -rr - rs + 0, r: rr + 0 };
  if (dr > ds) return { q: rq + 0, r: -rq - rs + 0 };
  return { q: rq + 0, r: rr + 0 };
}
