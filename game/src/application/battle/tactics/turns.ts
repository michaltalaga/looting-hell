import type { BattleState, SideId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";

/** A turn-based battle after a change, and what happened in it. */
export interface TacticalStep {
  readonly state: TacticalState;
  readonly events: readonly TacticalFact[];
}

/** The one side with fighters still standing, once every other has none; null while two or more stand. */
export function lastSideStanding(battle: BattleState): SideId | null {
  const standing = battle.sides.filter((side) => battle.fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  return standing.length === 1 ? (standing[0]?.id ?? null) : null;
}

/** What it brings that the fighter has acted: the turn goes on to the other side if it has a fighter yet to act, else back; a new round begins once all have acted. */
export function afterActivation(state: TacticalState, fighterId: string): readonly TacticalFact[] {
  const spent = [...state.spent, fighterId];
  const ready = (sideId: SideId) => state.battle.fighters.some((fighter) => fighter.sideId === sideId && isStanding(fighter) && !spent.includes(fighter.id));
  const sides = state.battle.sides.map((side) => side.id);
  const after = sides.indexOf(state.sideToAct);
  const next = [...sides.slice(after + 1), ...sides.slice(0, after + 1)].find(ready) ?? null;
  const ended: TacticalFact = { type: "activationEnded", fighterId, next };
  if (next !== null) return [ended];
  const round = state.round + 1;
  // Sides take turns to open a round.
  return [ended, { type: "roundStarted", round, sideId: sides[(round - 1) % sides.length] as SideId }];
}
