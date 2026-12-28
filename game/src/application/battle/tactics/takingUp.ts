import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { metresBetween } from "../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { placesOfThings, takesUp, thingOn } from "../../../domain/battle/thingsLying";
import type { TacticalStep } from "./turns";

/** How near to something, in metres, whoever comes for it takes it up: from beside it, as they would else walk into it. */
const WITHIN_REACH = 0.7;

/** Whoever comes for something that lies there takes it up, now that they are there: what is sure to happen once a walk to it ends. Pure, as commands are: time does this, not a side. */
export function takingUp(state: TacticalState, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): TacticalStep | null {
  if (state.phase === "over" || placesOfThings(state.battle).length === 0) return null;
  const events = state.battle.fighters.flatMap((fighter) => takenUp(state, fighter, knowledge) ?? []).slice(0, 1);
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

function takenUp({ battle }: TacticalState, fighter: BattleFighter, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): TacticalFact | null {
  const { at, route, blow, id: fighterId } = fighter;
  if (!isStanding(fighter) || blow) return null;
  const thing = thingOn(battle, route.at(-1) ?? at, space);
  if (!thing || !takesUp(battle, fighter, thing, tactics)) return null;
  const lies = "prize" in thing ? thing.prize.at : thing.find.at;
  if (metresBetween(at, lies) > WITHIN_REACH) return null;
  return "prize" in thing ? { type: "prizeTaken", fighterId } : { type: "findTaken", findId: thing.find.id, fighterId };
}
