import type { Board } from "../board";
import type { Point } from "../point";

/**
 * The kind of space a battle is fought in: free movement measured like a tape measure, a grid of
 * squares or hexes. Rules ask it about distances and ways, never doing geometry themselves.
 */
export interface BattleSpace {
  /** How far apart two spots are, in the space's own unit. */
  distance(from: Point, to: Point): number;
  /** Whether a fighter may stand here. */
  canStand(at: Point): boolean;
  /** The spot nearest to this one where a fighter may stand, or null when there is none. */
  nearestOpen(at: Point): Point | null;
  /** The spots a fighter walks through from one place to another, ending at the destination; null when it can't get there. */
  route(from: Point, to: Point): readonly Point[] | null;
}

/** Makes the space for a board, from the board's geometric twin. */
export type SpaceFactory = (board: Board) => BattleSpace;
