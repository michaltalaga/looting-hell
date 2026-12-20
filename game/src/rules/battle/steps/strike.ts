import type { BattleEvent } from "../../../domain/battle/battleEvents";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter, HOLD, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { FlowStep } from "../../../domain/battle/ports/battleFlow";
import { canReach, targetOf } from "./reach";

/** A real-time strike has no charge or flank to add to the blow. */
const NO_EDGE = 0;

/** Fighters within reach of their target face it and strike whenever they have recovered; a fighter out of wounds falls. */
export const strike: FlowStep = (state, seconds, context) => {
  let current = state;
  const events: BattleEvent[] = [];
  for (const { id } of state.fighters) {
    const fighter = findBattleFighter(current, id) as BattleFighter;
    if (!isStanding(fighter)) continue;
    const recovery = Math.max(0, fighter.recovery - seconds);
    const target = targetOf(current, fighter);
    if (!target || !canReach(fighter, target, context)) {
      if (recovery !== fighter.recovery) current = replaceBattleFighter(current, { ...fighter, recovery });
      continue;
    }
    const facing = { x: target.at.x - fighter.at.x, z: target.at.z - fighter.at.z };
    if (recovery > 0) {
      current = replaceBattleFighter(current, { ...fighter, recovery, facing, activity: "striking" });
      continue;
    }
    const outcome = context.rules.strike(fighter, target, NO_EDGE, context.random);
    events.push({ type: "struck", attackerId: fighter.id, defenderId: target.id, result: outcome.result });
    current = replaceBattleFighter(current, { ...fighter, recovery: context.rules.strikeInterval(fighter), facing, activity: "striking" });
    if (outcome.wounds > 0) current = wound(current, target, outcome.wounds, events);
  }
  return { state: current, events };
};

function wound(state: BattleState, target: BattleFighter, wounds: number, events: BattleEvent[]): BattleState {
  const woundsLeft = Math.max(0, target.woundsLeft - wounds);
  if (woundsLeft > 0) return replaceBattleFighter(state, { ...target, woundsLeft });
  events.push({ type: "fighterDown", fighterId: target.id });
  return replaceBattleFighter(state, { ...target, woundsLeft, activity: "down", order: HOLD, route: [] });
}
