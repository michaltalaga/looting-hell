import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import { inBothHands } from "../../../../domain/battle/plunder";
import { goesByPermit, letsBy } from "../../../../domain/battle/permit";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { seenBy } from "../../../../domain/battle/sight";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { fightersOf } from "../../../../domain/battle/tacticalState";
import { goalsAhead } from "../goalSign";
import { mayFinish } from "../winning";
import { orderForLoot } from "./orderForLoot";

/**
 * What the band does next while it walks about freely: all together attack whoever is in sight, or else some of them take up what lies
 * about, or all go where the first sign over the board says; nothing while they are on their way there, nor while they break something down, or are after an enemy,
 * even one out of sight for a moment: told otherwise then, they turned back and forth on a stair for good. As long as there is an enemy
 * nobody goes about with both hands full. Whoever goes by the band's permit is left alone: they ask for it, and let the band pass. Once their job is done and they have all they can carry, they are done.
 */
export function orderOnTheWay(state: TacticalState, sideId: SideId, { space, tactics, goals }: TacticalKnowledge): TacticalCommand | null {
  if (state.permit?.shown) return null;
  const own = fightersOf(state, sideId).filter(isStanding);
  const fighterIds = own.map(({ id }) => id);
  const isUnderWay = own.some(({ route }) => route.length > 0);
  const enemies = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter) && !letsBy(state, fighter.id));
  const laden = enemies.length > 0 ? own.find((fighter) => inBothHands(state.battle, fighter)) : undefined;
  if (laden) return { type: "putDown", sideId, fighterId: laden.id };
  if (isUnderWay && Object.keys(state.hunts).length > 0) return null;
  const seen = seenBy(state.battle, sideId, space, tactics);
  const [target] = nearestFirst(enemies.filter(({ id }) => seen.has(id) && !goesByPermit(state, id)), own, space);
  if (target) return { type: "attack", sideId, fighterIds, targetId: target.id };
  const loot = orderForLoot(state, sideId, tactics);
  if (loot) return loot;
  if (isUnderWay || (state.battering?.length ?? 0) > 0) return null;
  const [goal] = goalsAhead(state, sideId, seen, goals);
  if (!goal && mayFinish(state, sideId, goals)) return { type: "finish", sideId };
  if (goal?.left !== undefined) return { type: "batter", sideId, fighterIds };
  const to = goal?.at ?? nearestFirst(enemies, own, space)[0]?.at;
  return to ? { type: "send", sideId, fighterIds, to } : null;
}

/** These with whoever is nearest to anybody of the band first. */
function nearestFirst(enemies: readonly BattleFighter[], own: readonly BattleFighter[], space: TacticalKnowledge["space"]): readonly BattleFighter[] {
  const gap = (at: Point) => Math.min(...own.map((fighter) => space.distance(fighter.at, at)));
  return enemies.toSorted((one, other) => gap(one.at) - gap(other.at));
}
