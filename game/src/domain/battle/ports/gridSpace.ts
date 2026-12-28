import type { DoorId } from "../board";
import type { Point } from "../point";

/** One way a fighter can walk in a move: where it ends, how many cells it crosses, and the cells it walks through, ending there. */
export interface Walk {
  readonly to: Point;
  readonly steps: number;
  readonly route: readonly Point[];
}

/** What else limits a walk: cells it can't enter, such as other fighters', and cells where it must stop, such as next to an enemy. */
export interface WalkLimits {
  readonly occupied: (cell: Point) => boolean;
  readonly stopsAt: (cell: Point) => boolean;
}

/**
 * A space cut into cells, one fighter to a cell, such as hexes: what turn-based battles are fought on.
 * Spots are the centres of cells; rules ask it about distances and ways, never
 * knowing the cells' shape or doing geometry themselves.
 */
export interface GridSpace {
  /** The centre of every cell a fighter may stand on. */
  readonly cells: readonly Point[];
  /** The centre of every other cell of the grid: something stands there that closes it to everyone. Not those that only a house's walls stand on over or under the ground, as half of each is beside the house. */
  readonly closed: readonly Point[];
  /** How many cells apart two spots are. */
  distance(from: Point, to: Point): number;
  /** The centre of the cell holding this spot, open or not, or null off the grid. */
  cellAt(at: Point): Point | null;
  /** Whether a fighter may stand on the cell holding this spot. */
  isOpen(at: Point): boolean;
  /** Whether two spots lie in the same cell. */
  sameCell(first: Point, second: Point): boolean;
  /** The corners of the cell holding this spot, round its edge, for drawing it. */
  outline(cell: Point): readonly Point[];
  /** The open cells next to the one holding this spot, or round the spot itself where it lies off the grid, as between the last cells and the board's edge. */
  neighbours(cell: Point): readonly Point[];
  /** Every cell a fighter here can walk to in at most this many steps, with the way there; the cell it stands on is not among them. */
  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[];
  /** Every open cell joined to these, going from each cell to the next over none but those let in; the ones it starts from are among them. */
  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[];
  /** Whether somebody here sees the other spot: nothing tall stands between them. Out of a window one sees everything, but in only from right before it. */
  canSee(from: Point, to: Point): boolean;
  /** Whether two spots lie in one cell or in two next to each other, with neither a wall nor a closed door between them: near enough to come to blows. */
  touches(one: Point, other: Point): boolean;
  /** This grid with these doors open and all others closed. A closed one hides what is behind it but stops nobody: whoever comes to it opens it. */
  withOpen(doors: readonly DoorId[]): GridSpace;
}
