import type { BattleEvent } from "../../../domain/battle/battleEvents";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter, wounded } from "../../../domain/battle/battleState";
import { blowDue, followingThrough } from "../../../domain/battle/blow";
import type { BattleStep, FlowContext, FlowStep } from "../../../domain/battle/ports/battleFlow";
import { canReach } from "./reach";

/** A real-time strike has no charge or flank to add to the blow. */
const NO_EDGE = 0;

/** Blows whose moment has come land: one that finds its target still in reach is rolled, and a fighter out of wounds falls. */
export const landBlows: FlowStep = (state, _seconds, context) => {
  let current = state;
  const events: BattleEvent[] = [];
  for (const { id } of state.fighters) {
    // A fighter felled by a blow that landed before its own strikes no more.
    const fighter = findBattleFighter(current, id) as BattleFighter;
    const blow = blowDue(fighter, current.clock);
    if (!blow) continue;
    current = replaceBattleFighter(current, followingThrough(fighter, current.clock));
    const target = findBattleFighter(current, blow.targetId);
    if (!target || !isStanding(target)) continue;
    const landed = land(current, fighter, target, context);
    current = landed.state;
    events.push(...landed.events);
  }
  return { state: current, events };
};

/** What a blow does to the one it was swung at, who may have got out of its reach since. */
function land(state: BattleState, fighter: BattleFighter, target: BattleFighter, context: FlowContext): BattleStep {
  const outcome = canReach(fighter, target, context) ? context.rules.strike(fighter, target, NO_EDGE, context.random) : { result: "missed" as const, wounds: 0 };
  const struck: BattleEvent = { type: "struck", attackerId: fighter.id, defenderId: target.id, ...outcome };
  if (outcome.wounds === 0) return { state, events: [struck] };
  const after = wounded(target, outcome.wounds);
  return { state: replaceBattleFighter(state, after), events: isStanding(after) ? [struck] : [struck, { type: "fighterDown", fighterId: target.id }] };
}
