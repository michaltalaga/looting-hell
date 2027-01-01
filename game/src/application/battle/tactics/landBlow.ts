import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Blow } from "../../../domain/battle/blow";
import { blowDue, followingThrough } from "../../../domain/battle/blow";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { isSameSpot } from "../../../domain/battle/point";
import { armsOf, oddsOf } from "../../../domain/battle/strikes";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought } from "../../../domain/battle/tacticalState";
import type { Trait } from "../../../domain/battle/trait";
import { othersStruck, traitsInBlow, traitsWith } from "../../../domain/battle/traits";
import type { Weapon } from "../../../domain/battle/weapon";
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
  const attacker = state.battle.fighters.find((fighter) => blowDue(fighter, by) && !fighter.blow?.atBarrier);
  const blow = attacker && blowDue(attacker, by);
  if (!attacker || !blow) return { state, events: [] };
  const landed = struckAll({ ...state, battle: replaceBattleFighter(state.battle, followingThrough(attacker, state.battle.clock)) }, attacker.id, blow, context);
  const won = wonNow(landed.state, context);
  const goesOn = landed.state.activation !== null && isFought(landed.state) && !isUsedUp(landed.state, context);
  const since = won.length > 0 || goesOn ? won : afterActivation(landed.state, attacker.id, context);
  return { state: landed.events.reduce(stillReeling(state), applyTacticalEvents(landed.state, since)), events: [...landed.events, ...since] };
}

/** The blow at everybody it strikes, one after the other, whoever it is aimed at first. */
function struckAll(state: TacticalState, attackerId: BattleFighterId, blow: Blow, context: LandingContext): TacticalStep {
  const { battle } = state;
  const [attacker, target] = [findBattleFighter(battle, attackerId), findBattleFighter(battle, blow.targetId)];
  const weapon = attacker && armsOf(state, attacker, context).find(({ id }) => id === blow.weaponId);
  if (!attacker || !target || !weapon) return { state, events: [] };
  const asked = traitsWith(attacker, weapon, context).find(({ trait }) => trait.id === blow.traitId)?.trait;
  const others = othersStruck({ state, battle, attacker, defender: target, weapon, space: context.space }, context, asked);
  return [target, ...others].reduce<TacticalStep>((so, { id }) => {
    const events = struckOne(so.state, attackerId, id, { weapon, asked }, context);
    return { state: applyTacticalEvents(so.state, events), events: [...so.events, ...events] };
  }, { state, events: [] });
}

/** Its dice at one of them and what they do. Nothing moved since the swing, so its odds are still those it was swung with. A blow is one attack, which none is critical of. */
function struckOne(state: TacticalState, attackerId: BattleFighterId, defenderId: BattleFighterId, { weapon, asked }: { readonly weapon: Weapon; readonly asked?: Trait | undefined }, context: LandingContext): readonly TacticalFact[] {
  const [attacker, defender] = [findBattleFighter(state.battle, attackerId), findBattleFighter(state.battle, defenderId)];
  if (!attacker || !defender) return [];
  const roll = context.tactics.strike(oddsOf(state, attacker, defender, weapon, context, asked), context.random);
  const wounds = roll ?? 0;
  const events: TacticalFact[] = [
    { type: "struck", attackerId, defenderId, weaponId: weapon.id, result: wounds > 0 ? "wounded" : "missed", wounds },
    { type: "strikeRolled", attackerId, defenderId, weaponName: weapon.name, ...(asked && { traitName: asked.name }), attacks: 1, hits: roll === null ? 0 : 1, criticals: 0, wounds },
  ];
  if (wounds >= defender.woundsLeft && isStanding(defender)) return [...events, { type: "fighterDown", fighterId: defenderId, by: attackerId }];
  if (roll === null || !isStanding(defender)) return events;
  return traitsInBlow(attacker, weapon, context, asked).reduce<readonly TacticalFact[]>((so, { trait, kind }) => {
    const now = applyTacticalEvents(state, so);
    const hit = findBattleFighter(now.battle, defenderId);
    return hit && isStanding(hit) && kind.onHit ? [...so, ...kind.onHit(trait, { state: now, battle: now.battle, attacker, defender: hit, weapon, space: context.space })] : so;
  }, events);
}

/** Has whoever was sent back by a blow still on their way there, from where they stood before it. */
const stillReeling = (before: TacticalState) => (after: TacticalState, event: TacticalFact): TacticalState => {
  if (event.type !== "knockedBack") return after;
  const [from, reeling] = [findBattleFighter(before.battle, event.fighterId)?.at, findBattleFighter(after.battle, event.fighterId)];
  if (!from || !reeling || isSameSpot(from, event.to)) return after;
  const onTheWay: BattleFighter = { ...reeling, at: from, route: [event.to], activity: isStanding(reeling) ? "reeling" : "down" };
  return { ...after, battle: replaceBattleFighter(after.battle, onTheWay) };
};
