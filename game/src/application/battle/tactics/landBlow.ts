import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Blow } from "../../../domain/battle/blow";
import { blowDue, followingThrough } from "../../../domain/battle/blow";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsOf, oddsOf } from "../../../domain/battle/strikes";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought } from "../../../domain/battle/tacticalState";
import type { RandomSource } from "../../../domain/ports/randomSource";
import type { TacticalStep } from "./turns";
import { afterActivation, isUsedUp } from "./turns";
import { wonNow } from "./winning";

/** What landing a blow takes: the battle's rules, and its dice. */
export interface LandingContext extends TacticalKnowledge {
  readonly random: RandomSource;
}

/**
 * Lands the blow that is on its way, if it is due by this moment on the battle's clock: rolls its dice, takes the
 * wounds, and ends the battle, if it wins it for a side, or the striker's activation, if they may do nothing more. Pure, as commands are: time does this, not a side.
 */
export function landBlow(state: TacticalState, context: LandingContext, by: number = state.battle.clock): TacticalStep {
  // Nobody acts while a blow is on its way, so there is never a second one.
  const attacker = state.battle.fighters.find((fighter) => blowDue(fighter, by));
  const blow = attacker && blowDue(attacker, by);
  if (!attacker || !blow) return { state, events: [] };
  const struck = rolled(state, attacker, blow, context);
  const hurt = applyTacticalEvents({ ...state, battle: replaceBattleFighter(state.battle, followingThrough(attacker, state.battle.clock)) }, struck);
  const won = wonNow(hurt, context);
  const goesOn = hurt.activation !== null && isFought(hurt) && !isUsedUp(hurt, context);
  const since = won.length > 0 || goesOn ? won : afterActivation(hurt, attacker.id, context.turns);
  return { state: applyTacticalEvents(hurt, since), events: [...struck, ...since] };
}

/** The blow's dice and what they do. Nothing moved since the swing, so its odds are still those it was swung with. A blow is one attack, which none is critical of. */
function rolled(state: TacticalState, attacker: BattleFighter, blow: Blow, context: LandingContext): readonly TacticalFact[] {
  const target = findBattleFighter(state.battle, blow.targetId);
  const weapon = armsOf(state, attacker, context).find(({ id }) => id === blow.weaponId);
  if (!target || !weapon) return [];
  const roll = context.tactics.strike(oddsOf(state, attacker, target, weapon, context), context.random);
  const wounds = roll ?? 0;
  const events: TacticalFact[] = [
    { type: "struck", attackerId: attacker.id, defenderId: target.id, weaponId: weapon.id, result: wounds > 0 ? "wounded" : "missed", wounds },
    { type: "strikeRolled", attackerId: attacker.id, defenderId: target.id, weaponName: weapon.name, attacks: 1, hits: roll === null ? 0 : 1, criticals: 0, wounds },
  ];
  return wounds >= target.woundsLeft && isStanding(target) ? [...events, { type: "fighterDown", fighterId: target.id, by: attacker.id }] : events;
}
