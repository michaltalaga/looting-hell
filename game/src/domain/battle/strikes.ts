import type { BattleFighter } from "./battleState";
import type { StrikeOdds, TacticalKnowledge } from "./ports/tacticalRules";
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

/** The edge the situation gives a strike: every edge hook asked, their edges added up. */
export function edgeOf(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, walked: number, { space, edges }: Pick<TacticalKnowledge, "space" | "edges">): number {
  return edges.reduce((sum, edge) => sum + edge({ battle: state.battle, attacker, defender, walked, space }), 0);
}

/** The wounds a strike takes on average. */
export function expectedWounds(odds: StrikeOdds): number {
  return odds.attacks * (odds.criticalChance * odds.criticalDamage + (odds.hitChance - odds.criticalChance) * odds.damage);
}

/** The strike a fighter makes at a target: the one that the rules pick of all its weapons that reach it, or none when no weapon does. */
export function bestStrike(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, walked: number, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "edges">): StrikeOdds | null {
  const edge = edgeOf(state, attacker, defender, walked, knowledge);
  return knowledge.tactics.pick(weaponsReaching(state, attacker, defender, knowledge).map((weapon) => knowledge.tactics.odds(weapon, defender, edge)));
}
