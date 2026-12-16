import type { BattleFighter, BattleState, SideId } from "../../domain/battle/battleState";
import { HOLD, isStanding } from "../../domain/battle/battleState";
import type { BattleKnowledge } from "../../domain/battle/ports/battleFlow";
import type { OrderFor, SideController } from "../../domain/battle/ports/sideController";
import { targetOf } from "./steps/reach";

/** Seconds of battle between the computer's looks at the field. */
const THINK_EVERY = 0.5;

/**
 * The simplest computer player: every fighter goes for the nearest enemy standing and keeps at it
 * until that enemy falls. It looks again every so often, by the battle's own clock, so the same
 * battle always plays out the same way.
 */
export class SimpleAi implements SideController {
  private nextThought = 0;

  decide(state: BattleState, sideId: SideId, { space }: BattleKnowledge): readonly OrderFor[] {
    // A battle started over runs its clock from zero again.
    if (state.clock < this.nextThought - THINK_EVERY) this.nextThought = 0;
    if (state.clock < this.nextThought) return [];
    this.nextThought = state.clock + THINK_EVERY;
    const enemies = state.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter));
    return state.fighters
      .filter((fighter) => fighter.sideId === sideId && isStanding(fighter) && !targetOf(state, fighter))
      .flatMap((fighter): OrderFor[] => {
        const nearest = nearestOf(fighter, enemies, (a, b) => space.distance(a.at, b.at));
        if (nearest) return [{ fighterId: fighter.id, order: { type: "attack", targetId: nearest.id } }];
        return fighter.order.type === "hold" ? [] : [{ fighterId: fighter.id, order: HOLD }];
      });
  }
}

function nearestOf(fighter: BattleFighter, others: readonly BattleFighter[], distance: (a: BattleFighter, b: BattleFighter) => number): BattleFighter | null {
  let nearest: BattleFighter | null = null;
  for (const other of others) if (!nearest || distance(fighter, other) < distance(fighter, nearest)) nearest = other;
  return nearest;
}
