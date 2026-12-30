import type { BattleFighter } from "./battleState";
import type { StrikeOdds, StrikePlan, TacticalKnowledge } from "./ports/tacticalRules";
import type { Effort } from "./ports/turnAllowance";
import type { TacticalState } from "./tacticalState";
import type { Weapon } from "./weapon";

/** The weapons a fighter fights with: those it carries, or the rules' bare hands when it carries none. */
export function armsOf(state: TacticalState, fighter: BattleFighter, { tactics }: Pick<TacticalKnowledge, "tactics">): readonly Weapon[] {
  const carried = state.arms[fighter.id] ?? [];
  return carried.length > 0 ? carried : [tactics.unarmed];
}

/** Those of a fighter's weapons that reach a target from where they stand, by the rules. */
export function weaponsReaching(state: TacticalState, fighter: BattleFighter, target: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly Weapon[] {
  return knowledge.tactics.reaching(armsOf(state, fighter, knowledge), { battle: state.battle, attacker: fighter, defender: target, space: knowledge.space });
}

/** What a strike with this weapon may do, every edge hook asked and their edges added up. */
export function oddsOf(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, weapon: Weapon, { space, tactics, edges }: Pick<TacticalKnowledge, "space" | "tactics" | "edges">): StrikeOdds {
  const edge = edges.reduce((sum, hook) => sum + hook({ battle: state.battle, attacker, defender, weapon, space }), 0);
  return tactics.odds(weapon, attacker, defender, edge);
}

/** The wounds a strike takes on average. */
export function expectedWounds({ hitChance, damage }: StrikeOdds): number {
  return (hitChance * (damage.least + damage.most)) / 2;
}

/** What a fighter does to a target with what they have left, as the rules choose among all of its weapons that reach it; null when there is no blow to be had. */
export function bestStrike(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, effort: Effort, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "edges">): StrikePlan | null {
  const strikes = weaponsReaching(state, attacker, defender, knowledge).map((weapon) => oddsOf(state, attacker, defender, weapon, knowledge));
  return knowledge.tactics.plan(strikes, defender.woundsLeft, effort);
}

/** Whether any of a fighter's weapons is to be had for what they have left. */
export function mayStrike(state: TacticalState, fighter: BattleFighter, effort: Effort, knowledge: Pick<TacticalKnowledge, "tactics">): boolean {
  return armsOf(state, fighter, knowledge).some((weapon) => isToBeHad(weapon, effort, knowledge));
}

/** Whether a blow with this weapon is to be had for what somebody has left. */
export function isToBeHad(weapon: Weapon, { points, blows }: Effort, { tactics }: Pick<TacticalKnowledge, "tactics">): boolean {
  return blows > 0 && tactics.cost(weapon) <= points;
}
