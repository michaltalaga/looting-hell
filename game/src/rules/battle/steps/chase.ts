import { HOLD, isStanding } from "../../../domain/battle/battleState";
import type { FlowStep } from "../../../domain/battle/ports/battleFlow";
import { canReach, targetOf } from "./reach";

/** How far a target may move from the end of its chaser's way before the chaser finds a new one, in metres. */
const REROUTE_DISTANCE = 1;

/** Fighters told to attack find their way to their target, and stand down once it has fallen. */
export const chase: FlowStep = (state, _seconds, context) => {
  const fighters = state.fighters.map((fighter) => {
    if (!isStanding(fighter) || fighter.order.type !== "attack") return fighter;
    const target = targetOf(state, fighter);
    if (!target) return { ...fighter, order: HOLD, route: [] };
    if (canReach(fighter, target, context)) return fighter.route.length > 0 ? { ...fighter, route: [] } : fighter;
    const end = fighter.route.at(-1);
    if (end && context.space.distance(end, target.at) <= REROUTE_DISTANCE) return fighter;
    return { ...fighter, route: context.space.route(fighter.at, target.at) ?? [] };
  });
  return { state: { ...state, fighters }, events: [] };
};
