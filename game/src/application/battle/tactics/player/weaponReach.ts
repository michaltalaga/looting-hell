import type { BattleFighter } from "../../../../domain/battle/battleState";
import { inBothHands } from "../../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import type { GroundInReach } from "../../../../domain/battle/reach";
import { groundInReach, inReachTogether } from "../../../../domain/battle/reach";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { NOT_REACHED } from "../../../view/battle/boardHighlights";
import { KeptGround } from "./keptGround";

/** The ground that the weapons of somebody reach, worked out anew only for whoever stands elsewhere or has their hands full, or as a door has moved. */
export class WeaponReach {
  private readonly kept = new KeptGround<GroundInReach>(NOT_REACHED, inReachTogether);

  /** The ground these reach together from where they stand: the very same one until it changes. */
  of(fighters: readonly BattleFighter[], state: TacticalState, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): GroundInReach {
    const { battle } = state;
    return this.kept.of(fighters.map((fighter) => ({ id: fighter.id, from: JSON.stringify([battle.openDoors, fighter.at, inBothHands(battle, fighter)?.id]), ground: () => groundInReach(state, fighter, knowledge) })));
  }
}
