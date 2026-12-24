import type { BattleEvent } from "../../../domain/battle/battleEvents";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { doneStriking, swinging } from "../../../domain/battle/blow";
import type { FlowStep } from "../../../domain/battle/ports/battleFlow";
import { canReach, targetOf } from "./reach";

/** Fighters within reach of their target face it and start a strike whenever they have recovered from the last; its blow lands later. */
export const strike: FlowStep = (state, seconds, context) => {
  const events: BattleEvent[] = [];
  const fighters = state.fighters.map((fighter): BattleFighter => {
    if (!isStanding(fighter)) return fighter;
    const recovery = Math.max(0, fighter.recovery - seconds);
    const target = targetOf(state, fighter);
    if (!target || !canReach(fighter, target, context)) return doneStriking(recovery === fighter.recovery ? fighter : { ...fighter, recovery }, state.clock);
    if (recovery > 0) return { ...fighter, recovery, facing: { x: target.at.x - fighter.at.x, z: target.at.z - fighter.at.z } };
    const interval = context.rules.strikeInterval(fighter);
    events.push({ type: "swung", attackerId: fighter.id, defenderId: target.id });
    // The strike goes on until the next may start, so a fighter that keeps striking never stands idle between two.
    return { ...swinging(fighter, target, state.clock, { landsAfter: context.rules.blowLandsAfter(fighter), endsAfter: interval }), recovery: interval };
  });
  return { state: { ...state, fighters }, events };
};
