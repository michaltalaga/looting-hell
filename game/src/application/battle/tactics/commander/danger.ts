import type { BattleFighter } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { armsOf, expectedWounds } from "../../../../domain/battle/strikes";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { shareOfWounds } from "./shareOfWounds";

/**
 * How dangerous a place is for somebody: the share of their wounds these enemies may take there on average before they act again,
 * as far as walking and striking gets them. Each strikes only one, so whoever else of the band they could strike shares it.
 */
export function dangerFrom(state: TacticalState, acting: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): (at: Point) => number {
  const { space, tactics } = knowledge;
  const friends = state.battle.fighters.filter((other) => other.sideId === acting.sideId && other.id !== acting.id && isStanding(other));
  const threats = enemies.map((enemy) => {
    const steps = tactics.steps(enemy, state.battle);
    const blows = armsOf(state, enemy, knowledge).map((weapon) => ({ reach: steps + tactics.range(weapon), wounds: expectedWounds(tactics.odds(weapon, acting, 0)) }));
    const furthest = Math.max(...blows.map(({ reach }) => reach));
    return { enemy, blows, others: friends.filter(({ at }) => space.distance(at, enemy.at) <= furthest).length };
  });
  return (at) =>
    shareOfWounds(
      threats.reduce((sum, { enemy, blows, others }) => {
        const gap = space.distance(at, enemy.at);
        return sum + Math.max(0, ...blows.map(({ reach, wounds }) => (gap <= reach ? wounds : 0))) / (1 + others);
      }, 0),
      acting,
    );
}
