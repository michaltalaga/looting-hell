import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../../domain/battle/battleState";
import { inBothHands } from "../../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { seenBy } from "../../../../domain/battle/sight";
import { bestStrike, expectedWounds } from "../../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { fightersOf, isInFight } from "../../../../domain/battle/tacticalState";
import { walkTowards } from "../../../../domain/battle/walks";
import { bestMove } from "./bestMove";
import { shareOfWounds } from "./shareOfWounds";

/** What the band does next in a fight: picks who acts, has them put down what they have come upon and fills both hands, walks them to the best place there is for them, and has them strike. */
export function orderInTheFight(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
  const { activation, battle } = state;
  const seen = seenBy(battle, sideId, knowledge.space, knowledge.tactics);
  const enemies = battle.fighters.filter(({ id }) => seen.has(id));
  const acting = activation && findBattleFighter(battle, activation.fighterId);
  if (!acting) {
    const next = whoActs(state, sideId, enemies, knowledge);
    return next ? { type: "activate", sideId, fighterId: next.id } : null;
  }
  if (activation.struck) return null;
  const fighterId = acting.id;
  if (inBothHands(battle, acting)) return { type: "putDown", sideId, fighterId };
  const isYetToWalk = activation.walked === 0;
  if (enemies.length === 0) {
    const to = isYetToWalk ? towardsTheUnseen(state, acting, knowledge) : null;
    return to ? { type: "walk", sideId, fighterId, to } : null;
  }
  const { walk, target } = bestMove(state, acting, enemies, knowledge, { mayWalk: isYetToWalk });
  if (walk) return { type: "walk", sideId, fighterId, to: walk.to };
  return target ? { type: "strike", sideId, fighterId, targetId: target.id } : null;
}

/** Whoever yet to act can do the most where they stand, as each blow struck before the enemy's own counts; or whoever is nearest to the enemy. */
function whoActs(state: TacticalState, sideId: SideId, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): BattleFighter | undefined {
  const ready = fightersOf(state, sideId).filter((fighter) => isInFight(state, fighter) && !state.spent.includes(fighter.id));
  const does = (fighter: BattleFighter) =>
    Math.max(
      0,
      ...enemies.map((enemy) => {
        const odds = bestStrike(state, fighter, enemy, 0, knowledge);
        return odds ? shareOfWounds(expectedWounds(odds), enemy) : 0;
      }),
    );
  const gap = (fighter: BattleFighter) => Math.min(Infinity, ...enemies.map((enemy) => knowledge.space.distance(fighter.at, enemy.at)));
  const [first] = ready.map((fighter) => ({ fighter, does: does(fighter), gap: gap(fighter) })).toSorted((one, other) => other.does - one.does || one.gap - other.gap);
  return first?.fighter;
}

/** With nobody in sight, towards the nearest of the enemy all the same, as they are heard. */
function towardsTheUnseen(state: TacticalState, acting: BattleFighter, { space, tactics }: TacticalKnowledge) {
  const { battle } = state;
  const heard = battle.fighters.filter((fighter) => fighter.sideId !== acting.sideId && isStanding(fighter) && isInFight(state, fighter));
  const [nearest] = heard.toSorted((one, other) => space.distance(acting.at, one.at) - space.distance(acting.at, other.at));
  return nearest ? walkTowards(battle, acting, nearest.at, tactics.steps(acting, battle), { space, tactics })?.to : null;
}
