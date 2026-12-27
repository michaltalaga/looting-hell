import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Point } from "../../../domain/battle/point";
import { seenBy } from "../../../domain/battle/sight";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isInFight } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach, walksOf } from "../../../domain/battle/walks";

/**
 * The simplest computer player for a turn-based battle: it acts first with the fighter nearest an enemy
 * it can see, walks it as close as it can and strikes the weakest enemy one of its weapons reaches. It sees only what
 * its fighters see; seeing no enemy, it goes by ear, towards the nearest there is.
 */
export class TacticalAi implements TacticalController {
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
    if (state.phase !== "fighting" || state.sideToAct !== sideId) return null;
    const seen = seenBy(state.battle, sideId, knowledge.space, knowledge.tactics);
    const enemies = state.battle.fighters.filter((fighter) => seen.has(fighter.id));
    const acting = state.activation ? findBattleFighter(state.battle, state.activation.fighterId) : undefined;
    if (!state.activation || !acting) return this.activate(state, sideId, enemies, knowledge);
    const within = enemiesWithinReach(state, acting, knowledge).filter((enemy) => seen.has(enemy.id));
    const weakest = [...within].sort((a, b) => a.woundsLeft - b.woundsLeft)[0];
    if (weakest && !state.activation.struck) return { type: "strike", sideId, fighterId: acting.id, targetId: weakest.id };
    if (state.activation.walked === 0) {
      const heard = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
      const to = this.closestWalk(state, acting, enemies.length > 0 ? enemies : heard, knowledge);
      if (to) return { type: "walk", sideId, fighterId: acting.id, to };
    }
    return { type: "endActivation", sideId };
  }

  /** The fighter yet to act that stands nearest an enemy in sight, or the first yet to act. */
  private activate(state: TacticalState, sideId: SideId, enemies: readonly BattleFighter[], { space }: TacticalKnowledge): TacticalCommand | null {
    const ready = state.battle.fighters.filter((fighter) => fighter.sideId === sideId && isInFight(state, fighter) && !state.spent.includes(fighter.id));
    const gap = (fighter: BattleFighter) => Math.min(Infinity, ...enemies.map((enemy) => space.distance(fighter.at, enemy.at)));
    const chosen = [...ready].sort((a, b) => gap(a) - gap(b))[0];
    return chosen ? { type: "activate", sideId, fighterId: chosen.id } : null;
  }

  /** The cell the fighter can walk to from which it is the fewest steps on to one of these, if fewer than from where it stands: steps round houses and all, so nobody waits behind a wall. */
  private closestWalk(state: TacticalState, fighter: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): Point | null {
    const { space, tactics } = knowledge;
    const goal = enemies.toSorted((one, other) => space.distance(fighter.at, one.at) - space.distance(fighter.at, other.at))[0];
    if (!goal) return null;
    const ways = space.reachable(goal.at, Infinity, { occupied: () => false, stopsAt: () => false });
    const stepsFrom = (cell: Point) => ways.find(({ to }) => space.sameCell(to, cell))?.steps ?? Infinity;
    const walks = walksOf(state.battle, fighter, tactics.steps(fighter), knowledge).map(({ to }) => ({ to, steps: stepsFrom(to) }));
    const best = walks.toSorted((one, other) => one.steps - other.steps)[0];
    return best && best.steps < stepsFrom(fighter.at) ? best.to : null;
  }
}
