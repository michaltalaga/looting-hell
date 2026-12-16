import type { RandomSource } from "../../ports/randomSource";
import type { BattleEvent } from "../battleEvents";
import type { BattleState, SideId } from "../battleState";
import type { BattleRules } from "./battleRules";
import type { BattleSpace } from "./battleSpace";

/** What a battle's rules work with: its numbers, its space and its dice. */
export interface BattleKnowledge {
  readonly rules: BattleRules;
  readonly space: BattleSpace;
}

export interface FlowContext extends BattleKnowledge {
  readonly random: RandomSource;
}

/** A change of a battle's state and the facts it announces. */
export interface BattleStep {
  readonly state: BattleState;
  readonly events: readonly BattleEvent[];
}

/**
 * How a battle moves on: in real time, in turns, by activations. The flow decides who may give
 * orders now and what happens as the battle advances; nothing else assumes one or the other.
 */
export interface BattleFlow {
  /** The sides that may give orders now. */
  sidesToAct(state: BattleState): readonly SideId[];
  /** Lets this much time pass, in seconds: fighters carry out their orders. */
  advance(state: BattleState, seconds: number, context: FlowContext): BattleStep;
}

/** One step of a flow's advance, such as walking or striking. A flow runs its steps in order. */
export type FlowStep = (state: BattleState, seconds: number, context: FlowContext) => BattleStep;
