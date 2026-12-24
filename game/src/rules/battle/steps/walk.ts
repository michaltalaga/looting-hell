import type { BattleFighter } from "../../../domain/battle/battleState";
import { HOLD, isStanding } from "../../../domain/battle/battleState";
import type { BattleKnowledge, FlowStep } from "../../../domain/battle/ports/battleFlow";
import type { Point } from "../../../domain/battle/point";
import { canReach, targetOf } from "./reach";

/** Fighters walk along their ways as far as their speed takes them; one that arrives stands still, and one striking keeps its feet planted until its blow has landed. */
export const walk: FlowStep = (state, seconds, context) => {
  const fighters = state.fighters.map((fighter) => {
    if (!isStanding(fighter) || (fighter.blow && !fighter.blow.landed)) return fighter;
    const target = targetOf(state, fighter);
    if (fighter.route.length === 0 || (target && canReach(fighter, target, context))) return fighter.blow ? fighter : { ...fighter, activity: "idle" as const };
    return walked(fighter, seconds, context);
  });
  return { state: { ...state, fighters }, events: [] };
};

function walked(fighter: BattleFighter, seconds: number, { space, rules }: BattleKnowledge): BattleFighter {
  let left = rules.speed(fighter) * seconds;
  let at = fighter.at;
  let facing = fighter.facing;
  const route = [...fighter.route];
  while (left > 0 && route.length > 0) {
    const next = route[0] as Point;
    const distance = space.distance(at, next);
    if (distance > 0) facing = { x: next.x - at.x, z: next.z - at.z };
    if (distance <= left) {
      at = next;
      left -= distance;
      route.shift();
    } else {
      at = { x: at.x + (next.x - at.x) * (left / distance), z: at.z + (next.z - at.z) * (left / distance) };
      left = 0;
    }
  }
  const arrived = route.length === 0;
  return { ...fighter, at, facing, route, blow: null, activity: arrived ? "idle" : "moving", order: arrived && fighter.order.type === "moveTo" ? HOLD : fighter.order };
}
