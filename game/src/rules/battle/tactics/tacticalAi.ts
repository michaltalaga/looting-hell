import { askingsOf } from "../../../domain/battle/askings";
import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { traitToAskFor } from "../../../domain/battle/bestBlow";
import { hearersOf } from "../../../domain/battle/hearers";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Point } from "../../../domain/battle/point";
import { hasPrize } from "../../../domain/battle/prize";
import { seenBy } from "../../../domain/battle/sight";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { hasAskedFor, hasWalkedUp } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike, enemiesWithinReach, walkTowards } from "../../../domain/battle/walks";

/**
 * The simplest computer player for a turn-based battle: it acts first with the fighter nearest an enemy
 * it can see, walks it as close as it can and strikes the weakest enemy one of its weapons reaches, for as long as its action points last, by whichever of its
 * blows does the most. Whoever makes off with the prize comes before anybody else, and whoever has a bell rings it first where that brings others. It sees only what its fighters see; seeing no enemy, it goes by ear, towards the nearest there is.
 */
export class TacticalAi implements TacticalController {
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
    if (state.phase !== "fighting" || state.sideToAct !== sideId) return null;
    const seen = seenBy(state.battle, sideId, knowledge.space, knowledge.tactics);
    const enemies = state.battle.fighters.filter((fighter) => seen.has(fighter.id));
    const { activation } = state;
    const acting = activation ? findBattleFighter(state.battle, activation.fighterId) : undefined;
    if (!activation || !acting) return this.activate(state, sideId, enemies, knowledge);
    const { steps, effort } = turnLeft(state.battle, acting, activation, knowledge);
    const bell = this.callForHelp(state, activation, acting, effort.points, knowledge);
    if (bell) return { type: "call", sideId, fighterId: acting.id, trait: bell };
    const within = enemiesToStrike(state, acting, effort, knowledge).filter((enemy) => seen.has(enemy.id));
    const target = thiefIn(within, state) ?? within.toSorted((a, b) => a.woundsLeft - b.woundsLeft)[0];
    if (target) {
      const asked = traitToAskFor(state, activation, acting, target, knowledge);
      return { type: "strike", sideId, fighterId: acting.id, targetId: target.id, ...(asked && { trait: asked.id }) };
    }
    // Whoever has somebody in reach, but too little left to strike again, stays where they are.
    if (!hasWalkedUp(activation) && steps > 0 && enemiesWithinReach(state, acting, knowledge).length === 0) {
      const heard = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
      const to = this.closestWalk(state, steps, acting, enemies.length > 0 ? enemies : heard, knowledge);
      if (to) return { type: "walk", sideId, fighterId: acting.id, to };
    }
    return { type: "endActivation", sideId };
  }

  /** What there is to call others of the side with who keep watch elsewhere, by its trait's id, where any of them would hear it. */
  private callForHelp(state: TacticalState, activation: Activation, acting: BattleFighter, points: number, knowledge: TacticalKnowledge): string | undefined {
    const calls = askingsOf(state, acting, knowledge).filter(({ trait, kind }) => kind.asked === "call" && !hasAskedFor(activation, trait.id) && (kind.points?.(trait) ?? 0) <= points);
    return calls.find(({ weapon }) => hearersOf(state, weapon, acting.at, knowledge).some(({ nearest }) => nearest.sideId === acting.sideId))?.trait.id;
  }

  /** The fighter yet to act that stands nearest an enemy in sight, or the first yet to act. */
  private activate(state: TacticalState, sideId: SideId, enemies: readonly BattleFighter[], { space, turns }: TacticalKnowledge): TacticalCommand | null {
    const ready = state.battle.fighters.filter((fighter) => fighter.sideId === sideId && turns.isYetToAct(state, fighter));
    const gap = (fighter: BattleFighter) => Math.min(Infinity, ...enemies.map((enemy) => space.distance(fighter.at, enemy.at)));
    const chosen = [...ready].sort((a, b) => gap(a) - gap(b))[0];
    return chosen ? { type: "activate", sideId, fighterId: chosen.id } : null;
  }

  /** Where the fighter walks to come nearest to the closest of these, or to whoever of them has the prize. */
  private closestWalk(state: TacticalState, steps: number, fighter: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): Point | null {
    const { space } = knowledge;
    const { battle } = state;
    const goal = thiefIn(enemies, state) ?? enemies.toSorted((one, other) => space.distance(fighter.at, one.at) - space.distance(fighter.at, other.at))[0];
    return goal ? walkTowards(battle, fighter, goal.at, steps, knowledge)?.to ?? null : null;
  }
}

/** Whoever of these has the prize. */
function thiefIn(enemies: readonly BattleFighter[], { battle }: TacticalState): BattleFighter | undefined {
  return enemies.find((enemy) => hasPrize(battle, enemy));
}
