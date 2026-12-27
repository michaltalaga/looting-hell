import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { TacticalFact, Way } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/** The battle with these on their ways from where they are now. */
export function onTheirWays({ battle, ...state }: TacticalState, ways: readonly Way[]): TacticalState {
  if (ways.length === 0) return { ...state, battle };
  const routes = new Map(ways.map(({ fighterId, route }) => [fighterId, route]));
  return { ...state, battle: { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, route: routes.get(fighter.id) ?? fighter.route })) } };
}

/** These set out on their ways, as this event says: it has them there already, while here they walk there from where they are now. */
export function settingOut(state: TacticalState, event: TacticalFact & { readonly ways: readonly Way[] }): TacticalStep {
  return { state: { ...applyTacticalEvents(state, [event]), battle: onTheirWays(state, event.ways).battle }, events: [event] };
}
