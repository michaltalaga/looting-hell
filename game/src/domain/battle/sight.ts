import type { BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding } from "./battleState";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalRules } from "./ports/tacticalRules";

/** The standing enemies a side can see now: those at least one of its standing fighters sees. */
export function seenBy(battle: BattleState, sideId: SideId, space: GridSpace, tactics: TacticalRules): ReadonlySet<BattleFighterId> {
  const watchers = battle.fighters.filter((fighter) => fighter.sideId === sideId && isStanding(fighter));
  const enemies = battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
  return new Set(enemies.filter((enemy) => watchers.some((watcher) => tactics.sees(watcher, enemy, space))).map((enemy) => enemy.id));
}
