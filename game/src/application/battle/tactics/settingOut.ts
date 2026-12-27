import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { TacticalFact, Way } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/** These set out on their ways, as this event says: it has them there already, while here they walk there from where they are now. */
export function settingOut(state: TacticalState, event: TacticalFact & { readonly ways: readonly Way[] }): TacticalStep {
  const routes = new Map(event.ways.map(({ fighterId, route }) => [fighterId, route]));
  const fighters = state.battle.fighters.map((fighter) => ({ ...fighter, route: routes.get(fighter.id) ?? fighter.route }));
  return { state: { ...applyTacticalEvents(state, [event]), battle: { ...state.battle, fighters } }, events: [event] };
}
