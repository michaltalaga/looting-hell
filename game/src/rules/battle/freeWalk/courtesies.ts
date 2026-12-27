import type { BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";

/** What somebody does for another of their own where there is room for one alone: they step out of the way, wait, and then go on, or back to where they stood. */
export interface Courtesy {
  readonly goesBy: BattleFighterId;
  /** Where they stood in that one's way. */
  readonly metAt: Point;
  /** Where they wait. */
  readonly aside: Point;
}

/** Who lets whom by, kept from one moment to the next until it is done. */
export type Courtesies = Map<BattleFighterId, Courtesy>;
