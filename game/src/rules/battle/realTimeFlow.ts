import type { BattleEvent } from "../../domain/battle/battleEvents";
import type { BattleState, SideId } from "../../domain/battle/battleState";
import type { BattleFlow, BattleStep, FlowContext, FlowStep } from "../../domain/battle/ports/battleFlow";

/**
 * Real time: every side may give orders at any moment, and as time passes each step runs in turn
 * (walking, striking and so on). The steps are hooks: a new one is added in the composition root.
 */
export class RealTimeFlow implements BattleFlow {
  private readonly steps: readonly FlowStep[];

  constructor(steps: readonly FlowStep[]) {
    this.steps = steps;
  }

  sidesToAct(state: BattleState): readonly SideId[] {
    return state.sides.map((side) => side.id);
  }

  advance(state: BattleState, seconds: number, context: FlowContext): BattleStep {
    let current: BattleState = { ...state, clock: state.clock + seconds };
    const events: BattleEvent[] = [];
    for (const step of this.steps) {
      const result = step(current, seconds, context);
      current = result.state;
      events.push(...result.events);
    }
    return { state: current, events };
  }
}
