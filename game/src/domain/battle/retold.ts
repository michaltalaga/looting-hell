import { applyTacticalEvent } from "./applyTacticalEvent";
import type { TacticalFact } from "./tacticalEvents";
import type { TacticalState } from "./tacticalState";

/** Something that happened in a battle, and how the battle stood just before it. */
export interface Happening {
  readonly event: TacticalFact;
  readonly before: TacticalState;
}

/** A battle told again from all that is known of it: one thing after another, once it has opened. */
export function* retold(events: readonly TacticalFact[]): Generator<Happening> {
  let battle: TacticalState | null = null;
  for (const event of events) {
    if (battle) yield { event, before: battle };
    if (event.type === "battleOpened") battle = event.battle;
    else if (battle) battle = applyTacticalEvent(battle, event);
  }
}
