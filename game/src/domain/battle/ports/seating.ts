import type { Footprint } from "../footprint";
import type { Point } from "../point";

/**
 * Fits what stands on a board into its cells, so that a player sees at once which cells it closes: turned
 * along the cells, and moved to where it fills those it closes and leaves the others free.
 */
export interface Seating {
  /** The ways a thing may be turned and lie along the cells, in degrees. */
  readonly turns: readonly number[];
  /** How far the edge of a cell is from its middle at the nearest, in metres. */
  readonly cellRadius: number;
  /** The middle of the cell nearest to a spot. */
  middleNear(at: Point): Point;
  /** This ground moved to each of the spots near it where it fits the cells best, the nearest first. */
  seats(footing: Footprint): readonly Footprint[];
  /** This ground moved to each of the spots near it where every one of these openings in it, its doors and windows, comes to lie in the middle of the side that two cells share; the nearest first, and none where there is none. */
  seatsJoining(ground: Footprint, openings: readonly Footprint[]): readonly Footprint[];
}
