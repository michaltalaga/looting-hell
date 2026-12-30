import type { BattleFighter, BattleState } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { Effort } from "./ports/turnAllowance";
import type { Activation } from "./tacticalState";

/** What of a turn is left to whoever acts: steps to walk, and what they may give to blows. */
export interface TurnLeft {
  readonly steps: number;
  readonly effort: Effort;
}

const NO_EFFORT: Effort = { points: 0, blows: 0 };

/** What a fighter may still do in this turn of theirs, after what they have done in it. */
export function turnLeft(battle: BattleState, fighter: BattleFighter, activation: Activation, { tactics, allowance }: Pick<TacticalKnowledge, "tactics" | "allowance">): TurnLeft {
  const means = tactics.means(fighter, battle);
  return {
    steps: allowance.forbids("walk", activation, means) ? 0 : allowance.stepsLeft(activation, means),
    effort: allowance.forbids("strike", activation, means) ? NO_EFFORT : allowance.effortLeft(activation, means),
  };
}

/** What a fighter could give to blows with a whole turn before them. */
export function freshEffort(battle: BattleState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "allowance">): Effort {
  return turnLeft(battle, fighter, { fighterId: fighter.id, did: [] }, knowledge).effort;
}

/** What they could give to the one blow struck before anybody knows of them. */
export function freeEffort(battle: BattleState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "allowance">): Effort {
  return turnLeft(battle, fighter, { fighterId: fighter.id, did: [], isFree: true }, knowledge).effort;
}
