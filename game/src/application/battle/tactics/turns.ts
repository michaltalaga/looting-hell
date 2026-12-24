import type { BattleState, SideId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { TacticalEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";

/** A change of a turn-based battle's state and the facts it announces. */
export interface TacticalStep {
  readonly state: TacticalState;
  readonly events: readonly TacticalEvent[];
}

/** The one side with fighters still standing, once every other has none; null while two or more stand. */
export function lastSideStanding(battle: BattleState): SideId | null {
  const standing = battle.sides.filter((side) => battle.fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  return standing.length === 1 ? (standing[0]?.id ?? null) : null;
}

/** Marks the fighter as having acted, and hands the turn on: to the other side if it has a fighter yet to act, else back; a new round once all have acted. */
export function afterActivation(state: TacticalState, fighterId: string): TacticalStep {
  const spent = [...state.spent, fighterId];
  const events: TacticalEvent[] = [{ type: "activationEnded", fighterId }];
  const ready = (sideId: SideId) => state.battle.fighters.some((fighter) => fighter.sideId === sideId && isStanding(fighter) && !spent.includes(fighter.id));
  const sides = state.battle.sides.map((side) => side.id);
  const after = sides.indexOf(state.sideToAct);
  const next = [...sides.slice(after + 1), ...sides.slice(0, after + 1)].find(ready);
  if (next) return { state: { ...state, spent, activation: null, sideToAct: next }, events };
  const round = state.round + 1;
  // Sides take turns to open a round.
  const opener = sides[(round - 1) % sides.length] as SideId;
  events.push({ type: "roundStarted", round });
  return { state: { ...state, spent: [], activation: null, round, sideToAct: opener }, events };
}
