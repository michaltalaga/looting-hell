import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { seenBy } from "../../../domain/battle/sight";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import { settingOut } from "./settingOut";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/**
 * The side that walks about freely stops as somebody of a group it hasn't seen before comes in sight, if that is now: they notice
 * it only some steps later, so this is the moment to attack them by surprise or to keep away. Whoever sees them stops where they
 * still do, and whoever attacks already goes on. Pure, as commands are: time does this, not a side.
 */
export function sighting(state: TacticalState, { space, tactics, walk }: TacticalContext): TacticalStep | null {
  const [walking] = state.battle.sides;
  if (!walking) return null;
  const seen = seenBy(state.battle, walking.id, space, tactics);
  const enemies = state.battle.fighters.filter(({ id }) => seen.has(id) && !state.sighted?.includes(id));
  if (enemies.length === 0) return null;
  const own = fightersOf(state, walking.id).filter(isStanding);
  const seesFrom = (fighter: BattleFighter, at: Point) => enemies.some((enemy) => tactics.sees({ ...fighter, at }, enemy, space));
  const metres = ({ at }: BattleFighter) => Math.min(...enemies.map((enemy) => Math.hypot(enemy.at.x - at.x, enemy.at.z - at.z)));
  const [nearest] = own.filter((fighter) => seesFrom(fighter, fighter.at)).toSorted((one, other) => metres(one) - metres(other));
  if (!nearest) return null;
  const stopping = own.filter(({ id, route }) => route.length > 0 && !(id in state.hunts));
  return settingOut(state, { type: "sighted", by: nearest.id, whom: enemies.map(({ id }) => id), ways: walk.waysWhere(state.battle, stopping.map(({ id }) => id), (fighter, cell) => !seesFrom(fighter, fighter.at) || seesFrom(fighter, cell)) });
}
