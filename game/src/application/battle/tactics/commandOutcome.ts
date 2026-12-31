import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";

/** What came of a command: the battle after it and what happened, or why not. */
export type TacticalOutcome =
  | { readonly ok: true; readonly state: TacticalState; readonly events: readonly TacticalFact[] }
  | { readonly ok: false; readonly refusal: TacticalRefusal };

/** The battle with these things happened in it. */
export const accepted = (state: TacticalState, ...events: readonly TacticalFact[]): Extract<TacticalOutcome, { ok: true }> => ({ ok: true, state: applyTacticalEvents(state, events), events });
/** The same, with this fighter still on its way to where the events have it: walking there, or swinging its weapon. `moving` makes it so out of what the events have left of it. */
export const underWay = (fighterId: BattleFighterId, moving: (since: BattleFighter) => BattleFighter, state: TacticalState, ...events: readonly TacticalFact[]): TacticalOutcome => {
  const outcome = accepted(state, ...events);
  const since = findBattleFighter(outcome.state.battle, fighterId);
  return since ? { ...outcome, state: { ...outcome.state, battle: replaceBattleFighter(outcome.state.battle, moving(since)) } } : outcome;
};
export const refused = (refusal: TacticalRefusal): TacticalOutcome => ({ ok: false, refusal });
