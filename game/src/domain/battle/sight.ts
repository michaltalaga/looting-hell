import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding } from "./battleState";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalRules } from "./ports/tacticalRules";

const NOBODY: ReadonlySet<BattleFighterId> = new Set();

/** The standing enemies a side can see now: those at least one of its fighters sees who stands, or is one of these who have only just fallen. */
export function seenBy(battle: BattleState, sideId: SideId, space: GridSpace, tactics: TacticalRules, justFallen = NOBODY): ReadonlySet<BattleFighterId> {
  const isSeen = seenIn(battle, sideId, space, tactics, justFallen);
  return new Set(battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter) && isSeen(fighter)).map(({ id }) => id));
}

/** Tells of an enemy whether a side sees them now, for whoever asks about a few: looking for all of a side's enemies takes longer. */
export function seenIn(battle: BattleState, sideId: SideId, space: GridSpace, tactics: TacticalRules, justFallen = NOBODY): (enemy: BattleFighter) => boolean {
  const watchers = battle.fighters.filter((fighter) => fighter.sideId === sideId && (isStanding(fighter) || justFallen.has(fighter.id)));
  return (enemy) => watchers.some((watcher) => tactics.sees(watcher, enemy, space));
}
