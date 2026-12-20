import type { SideId } from "../battleState";
import type { TacticalCommand } from "../tacticalCommand";
import type { TacticalState } from "../tacticalState";
import type { TacticalKnowledge } from "./tacticalRules";

/**
 * Who commands a side of a turn-based battle when it is the side's turn: the computer, or later a player
 * across the network. Asked again after each command it gives, once the battle has played it out.
 */
export interface TacticalController {
  /** The next thing the side does, seeing the battle as it is; null for nothing. */
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null;
}
