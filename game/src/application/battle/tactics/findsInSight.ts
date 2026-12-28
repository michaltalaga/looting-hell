import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import { isStanding } from "../../../domain/battle/battleState";
import { lyingFinds } from "../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/** Things worth taking that somebody of the side they are for sees now, and nobody of it has seen before: from now on they know of them. Pure, as commands are: time does this, not a side. */
export function findsInSight(state: TacticalState, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): TacticalStep | null {
  const { battle } = state;
  const unknown = lyingFinds(battle).filter(({ isKnown }) => !isKnown);
  if (unknown.length === 0) return null;
  for (const fighter of fightersOf(state, battle.plunder?.sideId ?? "").filter(isStanding)) {
    const seen = unknown.filter((find) => tactics.sees(fighter, find, space));
    if (seen.length === 0) continue;
    const events: readonly TacticalFact[] = [{ type: "findsSeen", by: fighter.id, findIds: seen.map(({ id }) => id) }];
    return { state: applyTacticalEvents(state, events), events };
  }
  return null;
}
