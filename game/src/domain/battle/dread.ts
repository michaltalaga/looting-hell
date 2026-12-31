import type { BattleFighter } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import { mainArmsOf, oddsOf } from "./strikes";
import type { TacticalState } from "./tacticalState";
import { freshEffort } from "./turnLeft";

/** The wounds that a fighter takes off another on average in a turn beside them: what is saved where they don't get to it. */
export function dreadOf(fighter: BattleFighter, other: BattleFighter, state: TacticalState, knowledge: TacticalKnowledge): number {
  const strikes = mainArmsOf(state, fighter, knowledge).map((weapon) => oddsOf(state, fighter, other, weapon, knowledge));
  return knowledge.tactics.plan(strikes, other.woundsLeft, freshEffort(state.battle, fighter, knowledge))?.wounds ?? 0;
}
