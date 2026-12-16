import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { BattleKnowledge } from "../../../domain/battle/ports/battleFlow";

/** The standing fighter this one was told to attack, if there is one. */
export function targetOf(state: BattleState, fighter: BattleFighter): BattleFighter | null {
  if (fighter.order.type !== "attack") return null;
  const target = findBattleFighter(state, fighter.order.targetId);
  return target && isStanding(target) ? target : null;
}

export function canReach(fighter: BattleFighter, target: BattleFighter, { space, rules }: BattleKnowledge): boolean {
  return space.distance(fighter.at, target.at) <= rules.reach(fighter);
}
