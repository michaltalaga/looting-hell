import { askingsOf } from "../../../domain/battle/askings";
import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { traitToAskFor } from "../../../domain/battle/bestBlow";
import { hearersOf } from "../../../domain/battle/hearers";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { seenBy } from "../../../domain/battle/sight";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { hasAskedFor, hasWalkedUp } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike, enemiesWithinReach } from "../../../domain/battle/walks";
import { givingWay } from "./givingWay";
import { goingForThem, thiefIn } from "./goingForThem";
import { whoActsNext } from "./whoActsNext";

/**
 * The simplest computer player for a turn-based battle: it acts first with whoever has the most to do (`whoActsNext`), walks them up to the
 * enemies it can see and strikes the weakest one of their weapons reaches, for as long as their action points last, by whichever of their
 * blows does the most. Whoever stands in a passage makes room for those behind. Whoever makes off with the prize comes before anybody else, and
 * whoever has a bell rings it first where that brings others. It sees only what its fighters see; seeing no enemy, it goes by ear, towards the nearest there is.
 */
export class TacticalAi implements TacticalController {
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
    if (state.phase !== "fighting" || state.sideToAct !== sideId) return null;
    const seen = seenBy(state.battle, sideId, knowledge.space, knowledge.tactics);
    const goals = state.battle.fighters.filter((fighter) => (seen.size > 0 ? seen.has(fighter.id) : fighter.sideId !== sideId && isStanding(fighter)));
    const { activation } = state;
    const acting = activation ? findBattleFighter(state.battle, activation.fighterId) : undefined;
    if (!activation || !acting) return this.activate(state, sideId, goals, knowledge);
    const { steps, effort } = turnLeft(state.battle, acting, activation, knowledge);
    const bell = this.callForHelp(state, activation, acting, effort.points, knowledge);
    if (bell) return { type: "call", sideId, fighterId: acting.id, trait: bell };
    const within = enemiesToStrike(state, acting, effort, knowledge).filter((enemy) => seen.has(enemy.id));
    const target = thiefIn(within, state) ?? within.toSorted((a, b) => a.woundsLeft - b.woundsLeft)[0];
    // Whoever has somebody in reach, but too little left to strike again, stays where they are.
    const isToGoOn = !target && !hasWalkedUp(activation) && steps > 0 && enemiesWithinReach(state, acting, knowledge).length === 0;
    const to = (isToGoOn ? goingForThem(state, acting, steps, goals, knowledge)?.walk.to : null) ?? givingWay(state, activation, acting, goals, knowledge);
    if (to) return { type: "walk", sideId, fighterId: acting.id, to };
    if (!target) return { type: "endActivation", sideId };
    const asked = traitToAskFor(state, activation, acting, target, knowledge);
    return { type: "strike", sideId, fighterId: acting.id, targetId: target.id, ...(asked && { trait: asked.id }) };
  }

  /** What there is to call others of the side with who keep watch elsewhere, by its trait's id, where any of them would hear it. */
  private callForHelp(state: TacticalState, activation: Activation, acting: BattleFighter, points: number, knowledge: TacticalKnowledge): string | undefined {
    const calls = askingsOf(state, acting, knowledge).filter(({ trait, kind }) => kind.asked === "call" && !hasAskedFor(activation, trait.id) && (kind.points?.(trait) ?? 0) <= points);
    return calls.find(({ weapon }) => hearersOf(state, weapon, acting.at, knowledge).some(({ nearest, stay }) => !stay && nearest.sideId === acting.sideId))?.trait.id;
  }

  private activate(state: TacticalState, sideId: SideId, goals: readonly BattleFighter[], knowledge: TacticalKnowledge): TacticalCommand | null {
    const ready = state.battle.fighters.filter((fighter) => fighter.sideId === sideId && knowledge.turns.isYetToAct(state, fighter));
    const chosen = whoActsNext(state, ready, goals, knowledge);
    return chosen ? { type: "activate", sideId, fighterId: chosen.id } : null;
  }
}
