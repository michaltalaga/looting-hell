import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter, wounded } from "../../../domain/battle/battleState";
import type { Blow } from "../../../domain/battle/blow";
import { blowDue, followingThrough } from "../../../domain/battle/blow";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { bestStrike } from "../../../domain/battle/strikes";
import type { TacticalEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { RandomSource } from "../../../domain/ports/randomSource";
import type { TacticalStep } from "./turns";
import { afterActivation, lastSideStanding } from "./turns";

/** What landing a blow takes: the battle's rules, and its dice. */
export interface LandingContext extends TacticalKnowledge {
  readonly random: RandomSource;
}

/**
 * Lands the blow that is on its way, if it is due by this moment on the battle's clock: rolls its dice, takes the
 * wounds, and ends the striker's activation. Pure, as commands are: time does this, not a side.
 */
export function landBlow(state: TacticalState, context: LandingContext, by: number = state.battle.clock): TacticalStep {
  // Nobody acts while a blow is on its way, so there is never a second one.
  const attacker = state.battle.fighters.find((fighter) => blowDue(fighter, by));
  const blow = attacker && blowDue(attacker, by);
  if (!attacker || !blow) return { state, events: [] };
  const struck = rolled({ ...state, battle: replaceBattleFighter(state.battle, followingThrough(attacker, state.battle.clock)) }, attacker, blow, context);
  const winner = lastSideStanding(struck.state.battle);
  if (winner) return { state: { ...struck.state, phase: "over", activation: null, battle: { ...struck.state.battle, winner } }, events: [...struck.events, { type: "battleWon", sideId: winner }] };
  const ended = afterActivation(struck.state, attacker.id);
  return { state: ended.state, events: [...struck.events, ...ended.events] };
}

/** The blow's dice and what they do. Nothing moved since the swing, so its odds are still those it was swung with. */
function rolled(state: TacticalState, attacker: BattleFighter, blow: Blow, context: LandingContext): TacticalStep {
  const target = findBattleFighter(state.battle, blow.targetId);
  const odds = target && bestStrike(state, attacker, target, state.activation?.walked ?? 0, context);
  if (!target || !odds) return { state, events: [] };
  const roll = context.tactics.strike(odds, context.random);
  const events: TacticalEvent[] = [
    { type: "struck", attackerId: attacker.id, defenderId: target.id, weaponId: odds.weapon.id, result: roll.wounds > 0 ? "wounded" : "missed", wounds: roll.wounds },
    { type: "strikeRolled", attackerId: attacker.id, defenderId: target.id, weaponName: odds.weapon.name, attacks: odds.attacks, ...roll },
  ];
  if (roll.wounds === 0) return { state, events };
  const after = wounded(target, roll.wounds);
  const battle = replaceBattleFighter(state.battle, after);
  if (isStanding(after)) return { state: { ...state, battle }, events };
  const takedowns = { ...state.takedowns, [attacker.id]: (state.takedowns[attacker.id] ?? 0) + 1 };
  return { state: { ...state, battle, takedowns }, events: [...events, { type: "fighterDown", fighterId: target.id }] };
}
