import type { BattleFighter } from "./battleState";
import { inBothHands } from "./plunder";
import type { StrikeOdds, TacticalKnowledge } from "./ports/tacticalRules";
import type { TacticalState } from "./tacticalState";
import type { Weapon } from "./weapon";

/** The weapons a fighter fights with: those it carries, or the rules' bare hands when it carries none. */
export function armsOf(state: TacticalState, fighter: BattleFighter, { tactics }: Pick<TacticalKnowledge, "tactics">): readonly Weapon[] {
  const carried = state.arms[fighter.id] ?? [];
  return carried.length > 0 ? carried : [tactics.unarmed];
}

/** The weapons that reach a target from where the fighter stands, none while something is in both their hands: any at one next to it with no wall between them, and beyond that only those whose range it covers while the fighter sees it. */
export function weaponsReaching(state: TacticalState, fighter: BattleFighter, target: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly Weapon[] {
  const { space, tactics } = knowledge;
  const distance = space.distance(fighter.at, target.at);
  const longEnough = armsOf(state, fighter, knowledge).filter((weapon) => distance <= tactics.range(weapon));
  // What takes the longest to tell comes last: what stands between the two.
  if (longEnough.length === 0 || inBothHands(state.battle, fighter)) return [];
  return space.touches(fighter.at, target.at) || tactics.sees(fighter, target, space) ? longEnough : [];
}

/** The edge the situation gives a strike: every edge hook asked, their edges added up. */
export function edgeOf(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, walked: number, { space, edges }: Pick<TacticalKnowledge, "space" | "edges">): number {
  return edges.reduce((sum, edge) => sum + edge({ battle: state.battle, attacker, defender, walked, space }), 0);
}

/** The wounds a strike takes on average. */
export function expectedWounds(odds: StrikeOdds): number {
  return odds.attacks * (odds.criticalChance * odds.criticalDamage + (odds.hitChance - odds.criticalChance) * odds.damage);
}

/** The strike a fighter makes at a target: with the weapon that reaches it and takes the most wounds on average, or none when no weapon reaches. */
export function bestStrike(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, walked: number, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "edges">): StrikeOdds | null {
  const edge = edgeOf(state, attacker, defender, walked, knowledge);
  let best: StrikeOdds | null = null;
  for (const weapon of weaponsReaching(state, attacker, defender, knowledge)) {
    const odds = knowledge.tactics.odds(weapon, defender, edge);
    if (!best || expectedWounds(odds) > expectedWounds(best)) best = odds;
  }
  return best;
}
