import { ailmentOf } from "../../../../domain/battle/ailments";
import type { BattleFighter } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { armsOf, expectedWounds, pointsOf } from "../../../../domain/battle/strikes";
import type { Deed, TacticalState } from "../../../../domain/battle/tacticalState";
import { turnLeft } from "../../../../domain/battle/turnLeft";
import type { Weapon } from "../../../../domain/battle/weapon";
import { shareOfWounds } from "./shareOfWounds";

/** Up to how far away somebody may take so many wounds on average with one of their weapons. */
interface Threat {
  readonly reach: number;
  readonly wounds: number;
}

/**
 * How dangerous a place is for somebody: the share of their wounds these enemies may take there on average before they act again,
 * as far as walking and striking gets them, who strikes more often having walked less; whoever is stunned does nothing. Each strikes only one, so whoever else of the band they could strike shares it.
 */
export function dangerFrom(state: TacticalState, acting: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): (at: Point) => number {
  const { space } = knowledge;
  const friends = state.battle.fighters.filter((other) => other.sideId === acting.sideId && other.id !== acting.id && isStanding(other));
  const threats = enemies.filter((enemy) => !ailmentOf(enemy, "stunned")).map((enemy) => {
    const blows = armsOf(state, enemy, knowledge).flatMap((weapon) => threatsWith(weapon, state, enemy, acting, knowledge));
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

/** One for each blow with this weapon that a whole turn has room for: the more of them, the less way is left before the first. */
function threatsWith(weapon: Weapon, state: TacticalState, enemy: BattleFighter, acting: BattleFighter, knowledge: TacticalKnowledge): readonly Threat[] {
  const { tactics } = knowledge;
  const wounds = expectedWounds(tactics.odds(weapon, enemy, acting, 0));
  const threats: Threat[] = [];
  const did: Deed[] = [];
  let left = turnLeft(state.battle, enemy, { fighterId: enemy.id, did }, knowledge);
  const { points: first, again = first } = pointsOf(weapon, enemy, knowledge);
  for (let points = first; left.effort.blows > 0 && left.effort.points >= points; points = again) {
    did.push({ type: "strike", points });
    left = turnLeft(state.battle, enemy, { fighterId: enemy.id, did }, knowledge);
    threats.push({ reach: left.steps + tactics.range(weapon), wounds: wounds * did.length });
  }
  return threats;
}
