import type { BattleFighterId, BattleState, Order, SideId } from "../battleState";
import type { BattleKnowledge } from "./battleFlow";

export interface OrderFor {
  readonly fighterId: BattleFighterId;
  readonly order: Order;
}

/**
 * Who commands a side: a player through the screen, the computer, or later a player across the
 * network. The battle asks each side's controller in the same way and can't tell them apart.
 */
export interface SideController {
  /** The orders this side gives now, seeing the battle as it is. */
  decide(state: BattleState, sideId: SideId, knowledge: BattleKnowledge): readonly OrderFor[];
}
