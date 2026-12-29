import type { DoorId } from "../board";
import type { Point } from "../point";

/** One way a fighter can walk in a move: the cell where it ends, how many steps it takes, and the spots it leads over, ending there: no two further apart than a step. */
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

/** Where all that is looked for lies: no more than so many steps from a spot, as the crow flies. */
export interface Whereabouts {
  readonly at: Point;
  readonly steps: number;
}

/**
 * A space cut into cells, what turn-based battles are fought on: hexes with room for one fighter each, or cells so small that nobody
 * notices them and a fighter takes many. Rules ask it about distances and ways, never knowing the cells' shape or size or doing
 * geometry themselves. A step is as far as a fighter goes for a point of Move; across small cells a way takes parts of steps too.
 */
export interface GridSpace {
  /** Whether its cells are so small that nobody is to notice them: people go anywhere, and what is shown of it is ground, not cells. */
  readonly isSeamless: boolean;
  /** The centre of every cell a fighter may stand on. */
  readonly cells: readonly Point[];
  /** The centre of every other cell of the grid: something stands there that closes it to everyone. Not those that only a house's walls stand on over or under the ground, as half of each is beside the house. */
  readonly closed: readonly Point[];
  /** How long a step is, in metres. */
  readonly metresAStep: number;
  /** How many steps a walk has to have left to be worth setting out on. */
  readonly leastWalk: number;
  /** How many steps apart two spots are. */
  distance(from: Point, to: Point): number;
  /** The open cells no further from a spot than this many steps, whatever stands between. */
  within(at: Point, steps: number): readonly Point[];
  /** The centre of the cell holding this spot, open or not, or null off the grid: the very same point each time, so that cells can be looked up by it. */
  cellAt(at: Point): Point | null;
  /** Whether a fighter may stand on the cell holding this spot. */
  isOpen(at: Point): boolean;
  /** Whether two spots lie in the same cell. */
  sameCell(first: Point, second: Point): boolean;
  /** Whether two spots are too near to each other for somebody to stand at both. */
  crowds(one: Point, other: Point): boolean;
  /** Whether somebody here would stand in what lies at the other spot. */
  treadsOn(at: Point, lying: Point): boolean;
  /** Tells of a cell whether anybody at these spots crowds whoever stands there: for whoever asks about many cells, as looking at every spot for each takes far longer. */
  crowding(spots: readonly Point[]): (cell: Point) => boolean;
  /** Tells of a cell whether somebody there would stand in anything that lies at these spots, for the same use. */
  lyingAt(spots: readonly Point[]): (cell: Point) => boolean;
  /** Whether a spot is on stairs or right before or beyond them, where whoever stands is in everybody's way. */
  isAtStairs(at: Point): boolean;
  /** The corners of the cell holding this spot, round its edge, for drawing it. */
  outline(cell: Point): readonly Point[];
  /** The open cells next to the one holding this spot, or round the spot itself where it lies off the grid, as between the last cells and the board's edge. */
  neighbours(cell: Point): readonly Point[];
  /** Every cell a fighter here can walk to in at most this many steps, with the way there, the nearest first; the cell it stands on is not among them. */
  reachable(from: Point, steps: number, limits: WalkLimits): readonly Walk[];
  /** The way from here to the nearest cell that will do, however far that is, the first of those `reachable` gives without end; null where none can be got to. It is found far sooner by whoever says where all such cells lie. */
  nearest(from: Point, limits: WalkLimits, will: (cell: Point) => boolean, lie?: Whereabouts): Walk | null;
  /** Every open cell joined to these, going from each cell to the next over none but those let in; the ones it starts from are among them. */
  joinedTo(from: readonly Point[], letIn: (cell: Point) => boolean): readonly Point[];
  /** How many steps it takes from here over all of these spots. */
  stepsAlong(from: Point, way: readonly Point[]): number;
  /** Whether somebody here sees the other spot: nothing tall stands between them. Out of a window one sees everything, but in only from right before it. */
  canSee(from: Point, to: Point): boolean;
  /** Whether two spots are next to each other, or in one cell, with neither a wall nor a closed door between them: near enough to come to blows. */
  touches(one: Point, other: Point): boolean;
  /** Whether an enemy there holds up somebody who set out from here as they come to this cell: it is next to them. */
  holdsUp(enemy: Point, from: Point, cell: Point): boolean;
  /** This grid with these doors open and all others closed. A closed one hides what is behind it but stops nobody: whoever comes to it opens it. */
  withOpen(doors: readonly DoorId[]): GridSpace;
}
