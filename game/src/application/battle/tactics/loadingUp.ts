import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { SideId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { carriedBy, lyingFinds } from "../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { lyingPrize } from "../../../domain/battle/prize";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/** What a side's fighters who still stand would have taken by the end of a battle that went well: what it came for, and of all else that lies there as much as they have room for, shared out among them. */
export function loadingUp(state: TacticalState, sideId: SideId, { tactics }: Pick<TacticalKnowledge, "tactics">): TacticalStep {
  const { battle } = state;
  const prize = lyingPrize(battle);
  const [first] = fightersOf(state, sideId).filter(isStanding);
  const start: TacticalStep = { state, events: [] };
  const withPrize = prize?.sideId === sideId && first ? goOn(start, { type: "prizeTaken", fighterId: first.id }) : start;
  const finds = battle.plunder?.sideId === sideId ? lyingFinds(battle) : [];
  return finds.reduce((so, find) => {
    const [taker] = fightersOf(so.state, sideId)
      .filter((fighter) => isStanding(fighter) && tactics.hasRoomFor(carriedBy(so.state.battle, fighter), find))
      .toSorted((one, other) => carriedBy(so.state.battle, one).length - carriedBy(so.state.battle, other).length);
    return taker ? goOn(so, { type: "findTaken", findId: find.id, fighterId: taker.id }) : so;
  }, withPrize);
}

function goOn({ state, events }: TacticalStep, event: TacticalFact): TacticalStep {
  return { state: applyTacticalEvents(state, [event]), events: [...events, event] };
}
