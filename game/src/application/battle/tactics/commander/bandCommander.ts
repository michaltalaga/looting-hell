import type { SideId } from "../../../../domain/battle/battleState";
import type { TacticalController } from "../../../../domain/battle/ports/tacticalController";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { orderOnTheWay } from "./orderOnTheWay";
import { orderInTheFight } from "./orderInTheFight";

/**
 * Leads the player's band as a sensible player would, for battles nobody plays by hand: it goes for what the band has come for,
 * attacks whoever it comes upon by surprise, and in a fight weighs each move by what it does to the enemy against what the
 * enemy may do back. It asks the rules for every number, so it goes on making sense when they change.
 */
export class BandCommander implements TacticalController {
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
    if (state.phase === "walking") return orderOnTheWay(state, sideId, knowledge);
    return state.phase === "fighting" && state.sideToAct === sideId ? orderInTheFight(state, sideId, knowledge) : null;
  }
}
