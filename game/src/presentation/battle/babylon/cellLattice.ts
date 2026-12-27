import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";

/** Centres are told apart by their place rounded to this share of a metre. */
const KEY_SCALE = 50;

/** A cell of the ground as drawn: one of the grid's, or one past its edge that only holds the scenery there. */
export interface LatticeCell {
  readonly at: Point;
  /** How many cells past the grid's edge it lies: 0 on the grid. */
  readonly past: number;
  /** Which of its sides have no cell of the grid beyond them, a bit for each in the outline's order. */
  readonly open: number;
}

type FoundCell = Omit<LatticeCell, "open">;

/** One side of a cell, its corners in the outline's order. */
export interface LatticeEdge {
  readonly from: Point;
  readonly to: Point;
  readonly cell: LatticeCell;
}

/** Every cell of the ground, its shape, and the edges with nothing beyond them. */
export interface CellLattice {
  readonly cells: readonly LatticeCell[];
  /** A cell's corners, measured from its centre. */
  readonly corners: readonly Point[];
  readonly rim: readonly LatticeEdge[];
}

/**
 * The grid's cells, open or not, carried on past its edge as far as `keeps` says (it is asked about each cell
 * beyond, up to `most` cells out). A cell's neighbour is its mirror image across the edge they share, so it works
 * for any grid of one regular shape, such as hexes or squares.
 */
export function latticeOf(space: GridSpace, most: number, keeps: (cell: FoundCell) => boolean): CellLattice {
  const first = space.cells[0];
  if (!first) return { cells: [], corners: [], rim: [] };
  const corners = space.outline(first).map((corner) => ({ x: corner.x - first.x, z: corner.z - first.z }));
  const ways = corners.map((corner, index) => {
    const next = corners[(index + 1) % corners.length] as Point;
    return { x: corner.x + next.x, z: corner.z + next.z };
  });
  const found = new Map<string, FoundCell>([[keyOf(first), { at: first, past: 0 }]]);
  const refused = new Set<string>();
  const queue = [...found.values()];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head] as FoundCell;
    for (const way of ways) {
      const at = { x: cell.at.x + way.x, z: cell.at.z + way.z };
      const key = keyOf(at);
      if (found.has(key) || refused.has(key)) continue;
      const next = { at, past: space.cellAt(at) ? 0 : cell.past + 1 };
      // The grid's own cells come first, so a cell past its edge is counted from the nearest of them.
      if (next.past > 0 && (next.past > most || !keeps(next))) {
        refused.add(key);
        continue;
      }
      found.set(key, next);
      if (next.past === 0) queue.splice(head + 1, 0, next);
      else queue.push(next);
    }
  }
  const beyond = (cell: FoundCell, way: Point) => found.get(keyOf({ x: cell.at.x + way.x, z: cell.at.z + way.z }));
  const cells = [...found.values()].map((cell) => ({ ...cell, open: ways.reduce((bits, way, side) => bits | (beyond(cell, way)?.past === 0 ? 0 : 1 << side), 0) }));
  const rim = cells.flatMap((cell) =>
    ways.flatMap((way, index) => {
      if (beyond(cell, way)) return [];
      const [from, to] = [corners[index] as Point, corners[(index + 1) % corners.length] as Point];
      return [{ from: { x: cell.at.x + from.x, z: cell.at.z + from.z }, to: { x: cell.at.x + to.x, z: cell.at.z + to.z }, cell }];
    })
  );
  return { cells, corners, rim };
}

/** A cell's centre as a key: the same cell reached another way has the same one. */
export function keyOf(at: Point): string {
  return [at.x, at.z, heightOf(at)].map((metres) => Math.round(metres * KEY_SCALE)).join();
}
