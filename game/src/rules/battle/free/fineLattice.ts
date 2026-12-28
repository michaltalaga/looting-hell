import type { Footprint } from "../../../domain/battle/footprint";
import { cornersOf, distanceTo } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";

/** How wide the square cells are that ground is cut into for fighters who go anywhere, in metres: so small that nobody notices them, and as few as can be, as there are thousands. */
export const CELL = 0.3;
/** How much ground is left beyond the outermost cells on each side of a board, in metres: nobody stands half over its edge. */
const RIM = 0.4;

/** Where the small square cells of a board lie: in rows across it, numbered row by row. */
export class FineLattice {
  /** How wide a cell is, in metres. */
  readonly cell: number;
  /** How many cells there are. */
  readonly count: number;
  readonly columns: number;
  readonly rows: number;
  /** The corner of the first cell. */
  private readonly origin: Point;

  constructor({ width, depth }: { readonly width: number; readonly depth: number }, cell = CELL) {
    this.cell = cell;
    [this.columns, this.rows] = [width, depth].map((length) => Math.max(1, Math.floor((length - 2 * RIM) / this.cell))) as [number, number];
    this.origin = { x: (width - this.columns * this.cell) / 2, z: (depth - this.rows * this.cell) / 2 };
    this.count = this.columns * this.rows;
  }

  centreOf(index: number): Point {
    return { x: this.origin.x + ((index % this.columns) + 0.5) * this.cell, z: this.origin.z + (Math.floor(index / this.columns) + 0.5) * this.cell };
  }

  /** The number of the cell holding a spot, or null beyond the last ones. */
  indexAt(at: Point): number | null {
    return this.indexOf(Math.floor((at.x - this.origin.x) / this.cell), Math.floor((at.z - this.origin.z) / this.cell));
  }

  indexOf(column: number, row: number): number | null {
    return column < 0 || row < 0 || column >= this.columns || row >= this.rows ? null : row * this.columns + column;
  }

  cornersOf(index: number): readonly Point[] {
    const { x, z } = this.centreOf(index);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([right, up]) => ({ x: x + ((right as number) * this.cell) / 2, z: z + ((up as number) * this.cell) / 2 }));
  }

  /** The cells whose middle lies nearer than this many metres to some ground. */
  within(metres: number, ground: Footprint): readonly number[] {
    const corners = cornersOf(ground);
    const range = (values: readonly number[], from: number, most: number) => {
      const first = Math.max(0, Math.floor((Math.min(...values) - metres - from) / this.cell));
      const last = Math.min(most - 1, Math.floor((Math.max(...values) + metres - from) / this.cell));
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, step) => first + step);
    };
    const columns = range(corners.map(({ x }) => x), this.origin.x, this.columns);
    const rows = range(corners.map(({ z }) => z), this.origin.z, this.rows);
    return rows.flatMap((row) => columns.map((column) => row * this.columns + column)).filter((index) => distanceTo(ground, this.centreOf(index)) < metres);
  }
}
