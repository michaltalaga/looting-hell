import { inBothHands } from "../../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import type { GroundInReach } from "../../../../domain/battle/reach";
import { groundInReach, inReachTogether } from "../../../../domain/battle/reach";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { NOT_REACHED } from "../../../view/battle/boardHighlights";
import type { Armed } from "../fighterMoves";
import { KeptGround } from "./keptGround";

/** The ground that the weapons of somebody reach, worked out anew only for whoever stands elsewhere or has other weapons to use, or as a door has moved. */
export class WeaponReach {
  private readonly kept = new KeptGround<GroundInReach>(NOT_REACHED, inReachTogether);

  /** The ground these reach together from where they stand: the very same one until it changes. */
  of(armed: readonly Armed[], state: TacticalState, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): GroundInReach {
    const { battle } = state;
    return this.kept.of(armed.map(({ fighter, arms, within }) => ({ id: fighter.id, from: JSON.stringify([battle.openDoors, fighter.at, inBothHands(battle, fighter)?.id, arms.map(({ id }) => id), within]), ground: () => groundInReach(state, fighter, arms, knowledge, within) })));
  }
}
