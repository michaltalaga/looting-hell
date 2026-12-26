import type { BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding } from "./battleState";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalRules } from "./ports/tacticalRules";

const NOBODY: ReadonlySet<BattleFighterId> = new Set();

/** The standing enemies a side can see now: those at least one of its fighters sees who stands, or is one of these who have only just fallen. */
export function seenBy(battle: BattleState, sideId: SideId, space: GridSpace, tactics: TacticalRules, justFallen = NOBODY): ReadonlySet<BattleFighterId> {
  const watchers = battle.fighters.filter((fighter) => fighter.sideId === sideId && (isStanding(fighter) || justFallen.has(fighter.id)));
  const enemies = battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
  return new Set(enemies.filter((enemy) => watchers.some((watcher) => tactics.sees(watcher, enemy, space))).map((enemy) => enemy.id));
}
