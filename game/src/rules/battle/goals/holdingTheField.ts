import { lastSideStanding } from "../../../domain/battle/battleState";
import type { Goal } from "../../../domain/battle/ports/goal";

/**
 * Being the only side with anybody left standing. Those who beat off the first side, which came by itself, have won at once; the
 * first side holds the field and walks about on it until it has seen enough. A battle won by nothing else, as when the enemy left, is won so.
 */
export const holdingTheField: Goal = {
  reached: ({ battle }) => {
    const last = lastSideStanding(battle);
    return last !== null && last !== battle.sides[0]?.id ? { sideId: last, events: [] } : null;
  },
  isDone: ({ battle }, sideId) => lastSideStanding(battle) === sideId,
  victory: () => "The enemy is broken. The field is yours.",
};
