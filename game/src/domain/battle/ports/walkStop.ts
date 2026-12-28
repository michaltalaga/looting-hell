import type { BattleFighter, BattleState } from "../battleState";
import type { Point } from "../point";
import type { GridSpace } from "./gridSpace";
import type { TacticalRules } from "./tacticalRules";

/** What a walk's stops look at: the battle, who walks, from where they are now, and the enemies who may be in their way: those they know of as a way is looked for, all there are once they are on it. */
export interface WalkSituation {
  readonly battle: BattleState;
  readonly walker: BattleFighter;
  readonly enemies: readonly BattleFighter[];
  readonly space: GridSpace;
  readonly tactics: TacticalRules;
}

/**
 * One thing that ends a walk in a fight where the walker comes to it, such as an enemy beside the way. Told the situation once, it answers
 * for each cell whether they stop there: any one that says so will do. Hooks, so new ones plug in.
 */
export type WalkStop = (situation: WalkSituation) => (cell: Point) => boolean;
