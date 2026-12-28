import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { isStanding, lastSideStanding } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { seenBy } from "../../../../domain/battle/sight";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { fightersOf } from "../../../../domain/battle/tacticalState";
import { goalSign } from "../goalSign";

/** What the band does next while it walks about freely: all together attack whoever is in sight, or else go where the sign over the board says; nothing while they are on their way there. */
export function orderOnTheWay(state: TacticalState, sideId: SideId, { space, tactics }: TacticalKnowledge): TacticalCommand | null {
  const own = fightersOf(state, sideId).filter(isStanding);
  const fighterIds = own.map(({ id }) => id);
  const isUnderWay = own.some(({ route }) => route.length > 0);
  const goal = goalSign(state, sideId);
  if (!goal && lastSideStanding(state.battle) === sideId) return { type: "finish", sideId };
  const enemies = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
  const seen = seenBy(state.battle, sideId, space, tactics);
  const [target] = nearestFirst(enemies.filter(({ id }) => seen.has(id)), own, space);
  if (target && !(isUnderWay && Object.keys(state.hunts).length > 0)) return { type: "attack", sideId, fighterIds, targetId: target.id };
  const to = goal?.at ?? nearestFirst(enemies, own, space)[0]?.at;
  return to && !isUnderWay ? { type: "send", sideId, fighterIds, to } : null;
}

/** These with whoever is nearest to anybody of the band first. */
function nearestFirst(enemies: readonly BattleFighter[], own: readonly BattleFighter[], space: TacticalKnowledge["space"]): readonly BattleFighter[] {
  const gap = (at: Point) => Math.min(...own.map((fighter) => space.distance(fighter.at, at)));
  return enemies.toSorted((one, other) => gap(one.at) - gap(other.at));
}
