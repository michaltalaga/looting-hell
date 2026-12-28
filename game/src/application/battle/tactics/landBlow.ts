import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, lastSideStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Blow } from "../../../domain/battle/blow";
import { blowDue, followingThrough } from "../../../domain/battle/blow";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { bestStrike } from "../../../domain/battle/strikes";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought, stepsWalked } from "../../../domain/battle/tacticalState";
import type { RandomSource } from "../../../domain/ports/randomSource";
import type { TacticalStep } from "./turns";
import { afterActivation, isUsedUp } from "./turns";

/** What landing a blow takes: the battle's rules, and its dice. */
export interface LandingContext extends TacticalKnowledge {
  readonly random: RandomSource;
}

/**
 * Lands the blow that is on its way, if it is due by this moment on the battle's clock: rolls its dice, takes the
 * wounds, and ends the striker's activation if they may do nothing more. Whoever fells the last of the first side wins the battle by it; the first side,
 * which came by itself, holds the field and walks about on it until it has seen enough (`finish`). Pure, as commands are: time does this, not a side.
 */
export function landBlow(state: TacticalState, context: LandingContext, by: number = state.battle.clock): TacticalStep {
  // Nobody acts while a blow is on its way, so there is never a second one.
  const attacker = state.battle.fighters.find((fighter) => blowDue(fighter, by));
  const blow = attacker && blowDue(attacker, by);
  if (!attacker || !blow) return { state, events: [] };
  const struck = rolled(state, attacker, blow, context);
  const hurt = applyTacticalEvents({ ...state, battle: replaceBattleFighter(state.battle, followingThrough(attacker, state.battle.clock)) }, struck);
  const last = lastSideStanding(hurt.battle);
  const isBeatenOff = last !== null && last !== hurt.battle.sides[0]?.id;
  const goesOn = hurt.activation !== null && isFought(hurt) && !isUsedUp(hurt, context);
  const since: readonly TacticalFact[] = isBeatenOff ? [{ type: "battleWon", sideId: last }] : goesOn ? [] : afterActivation(hurt, attacker.id, context.turns);
  return { state: applyTacticalEvents(hurt, since), events: [...struck, ...since] };
}

/** The blow's dice and what they do. Nothing moved since the swing, so its odds are still those it was swung with. */
function rolled(state: TacticalState, attacker: BattleFighter, blow: Blow, context: LandingContext): readonly TacticalFact[] {
  const target = findBattleFighter(state.battle, blow.targetId);
  const odds = target && bestStrike(state, attacker, target, state.activation ? stepsWalked(state.activation) : 0, context);
  if (!target || !odds) return [];
  const roll = context.tactics.strike(odds, context.random);
  const events: TacticalFact[] = [
    { type: "struck", attackerId: attacker.id, defenderId: target.id, weaponId: odds.weapon.id, result: roll.wounds > 0 ? "wounded" : "missed", wounds: roll.wounds },
    { type: "strikeRolled", attackerId: attacker.id, defenderId: target.id, weaponName: odds.weapon.name, attacks: odds.attacks, ...roll },
  ];
  return roll.wounds >= target.woundsLeft && isStanding(target) ? [...events, { type: "fighterDown", fighterId: target.id, by: attacker.id }] : events;
}
