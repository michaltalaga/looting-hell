import { isStanding } from "../../../domain/battle/battleState";
import { inBothHands } from "../../../domain/battle/plunder";
import type { Goal } from "../../../domain/battle/ports/goal";
import { fightersOf, hasRivals } from "../../../domain/battle/tacticalState";

/** Getting out what somebody carries in both hands, which wins nothing, but is the side's only once it is out, as long as anybody is left to keep it from them. */
export const bringingOutLoot: Goal = {
  wayOut: (state, sideId) => {
    const { battle } = state;
    const isLaden = hasRivals(state, sideId) && fightersOf(state, sideId).some((fighter) => isStanding(fighter) && inBothHands(battle, fighter));
    return isLaden ? (battle.plunder?.wayOut ?? []) : [];
  },
};
