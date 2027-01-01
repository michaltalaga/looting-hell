import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { SideId } from "../../../domain/battle/battleState";
import { lastSideStanding } from "../../../domain/battle/battleState";
import type { Goal } from "../../../domain/battle/ports/goal";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

type Goals = Pick<TacticalKnowledge, "goals" | "space">;

/** The end of the battle, if a side has got what it was out for: what came of that, and that it has won; nothing where none has. */
export function wonNow(state: TacticalState, { goals, space }: Goals): readonly TacticalFact[] {
  for (const { reached } of goals) {
    const won = reached?.(state, space);
    if (won) return [...won.events, { type: "battleWon", sideId: won.sideId }];
  }
  return [];
}

/** The same as time goes by. Pure, as commands are: time does this, not a side. */
export function winning(state: TacticalState, context: Goals): TacticalStep | null {
  const events = state.phase === "over" ? [] : wonNow(state, context);
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

/** Whether a side can still leave the field to another. */
export function mayRetreat({ phase, battle }: Pick<TacticalState, "phase" | "battle">): boolean {
  return phase !== "over" && lastSideStanding(battle) === null;
}

/** Whether a side has won whenever it says so. */
export function mayFinish(state: TacticalState, sideId: SideId, goals: readonly Goal[]): boolean {
  return state.phase !== "over" && goals.some(({ isDone }) => isDone?.(state, sideId)) && !goals.some(({ isStillToDo }) => isStillToDo?.(state, sideId));
}
