import type { BattleFighter } from "./battleState";
import { inBothHands } from "./plunder";
import { metresAcross } from "./point";
import type { StrikeOdds, StrikePlan, TacticalKnowledge } from "./ports/tacticalRules";
import type { BlowSituation } from "./ports/traitKind";
import type { Effort } from "./ports/turnAllowance";
import type { TacticalRefusal } from "./tacticalRefusal";
import type { TacticalState } from "./tacticalState";
import type { Trait } from "./trait";
import { loadingOf, traitsInBlow, traitsWith, withinOf } from "./traits";
import type { Weapon } from "./weapon";

/** What the odds of a blow are worked out from. */
type ForOdds = Pick<TacticalKnowledge, "space" | "tactics" | "edges" | "traits">;

/** The weapons a fighter fights with: those it carries, or the rules' bare hands when it carries none. */
export function armsOf(state: TacticalState, fighter: BattleFighter, { tactics }: Pick<TacticalKnowledge, "tactics">): readonly Weapon[] {
  const carried = state.arms[fighter.id] ?? [];
  return carried.length > 0 ? carried : [tactics.unarmed];
}

/** What a fighter is sent into a fight for: the weapons that shoot, where they have any, and else all of them. */
export function mainArmsOf(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics">): readonly Weapon[] {
  const arms = armsOf(state, fighter, knowledge);
  const shooting = arms.filter(({ shoots }) => shoots);
  return shooting.length > 0 ? shooting : arms;
}

/** Those of a fighter's weapons that reach a target from where they stand, by the rules. */
export function weaponsReaching(state: TacticalState, fighter: BattleFighter, target: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly Weapon[] {
  return knowledge.tactics.reaching(armsOf(state, fighter, knowledge), { battle: state.battle, attacker: fighter, defender: target, space: knowledge.space });
}

/** What a strike with this weapon may do: every edge hook asked and their edges added up, then every trait at work in it, with the one asked for, if one is. */
export function oddsOf(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, weapon: Weapon, knowledge: ForOdds, asked?: Trait): StrikeOdds {
  const { space, tactics, edges } = knowledge;
  const blow = { state, battle: state.battle, attacker, defender, weapon, space };
  const edge = edges.reduce((sum, hook) => sum + hook(blow), 0);
  const plain = { ...tactics.odds(weapon, attacker, defender, edge), ...pointsOf(weapon, attacker, knowledge) };
  const odds = traitsInBlow(attacker, weapon, knowledge, asked).reduce((so, { trait, kind }) => kind.odds?.(so, trait, blow) ?? so, plain);
  return asked ? { ...odds, trait: asked } : odds;
}

/** The action points that a blow with this weapon takes this fighter, and the next one after it: whatever has been shot has to be loaded first. */
export function pointsOf(weapon: Weapon, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): Pick<StrikeOdds, "points" | "again"> {
  const [cost, loading] = [knowledge.tactics.cost(weapon), loadingOf(fighter, weapon, knowledge)];
  if (loading === 0) return { points: cost };
  return { points: isLoaded(weapon, fighter) ? cost : cost + loading, again: cost + loading };
}

/** Whether a fighter's weapon is ready to shoot, as each is that need not be loaded. */
export function isLoaded({ id }: Pick<Weapon, "id">, { unloaded = [] }: BattleFighter): boolean {
  return !unloaded.includes(id);
}

/** What a fighter does to a thing that stands in their way, with whatever does the most to it of all they strike with by hand: their bare hands where they only shoot. */
export function oddsAtThing(state: TacticalState, fighter: BattleFighter, { tactics }: Pick<TacticalKnowledge, "tactics">): StrikeOdds {
  const byHand = armsOf(state, fighter, { tactics }).filter(({ shoots }) => !shoots);
  const odds = [...byHand, ...(byHand.length > 0 ? [] : [tactics.unarmed])].map((weapon) => tactics.oddsAtThing(weapon, fighter));
  return odds.reduce((best, one) => (expectedWounds(one) > expectedWounds(best) ? one : best));
}

/** The wounds a strike takes on average. */
export function expectedWounds({ hitChance, damage }: StrikeOdds): number {
  return (hitChance * (damage.least + damage.most)) / 2;
}

/** The chance that somebody hit so is still on their feet. */
export function isStandingAfter({ damage: { least, most } }: StrikeOdds, { woundsLeft }: Pick<BattleFighter, "woundsLeft">): number {
  if (woundsLeft > most) return 1;
  return woundsLeft <= least ? 0 : (woundsLeft - least) / (most - least + 1);
}

/** What a fighter does to a target with what they have left, as the rules choose among all of its weapons that reach it; null when there is no blow to be had. With a trait asked for it is one blow, with a weapon that has it. */
export function bestStrike(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, effort: Effort, knowledge: ForOdds, asked?: Trait): StrikePlan | null {
  const weapons = weaponsFor(state, attacker, defender, knowledge, asked);
  const strikes = weapons.map((weapon) => oddsOf(state, attacker, defender, weapon, knowledge, asked));
  return knowledge.tactics.plan(strikes, defender.woundsLeft, asked ? { ...effort, blows: Math.min(1, effort.blows) } : effort);
}

/** The weapons that reach the defender, or of them those that strike them so, where a trait is asked for. */
export function weaponsFor(state: TacticalState, attacker: BattleFighter, defender: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "traits">, asked?: Trait): readonly Weapon[] {
  const reaching = weaponsReaching(state, attacker, defender, knowledge);
  if (!asked) return reaching;
  return reaching.filter((weapon) => traitsWith(attacker, weapon, knowledge).some(({ trait }) => trait.id === asked.id) && !refusalOf(asked, { state, attacker, defender, weapon }, knowledge));
}

/** What a trait has against a blow of its kind with this weapon, if anything. */
function refusalOf({ id }: Trait, blow: Omit<BlowSituation, "battle" | "space">, knowledge: Pick<TacticalKnowledge, "space" | "traits">): TacticalRefusal | null {
  const asked = traitsWith(blow.attacker, blow.weapon, knowledge).find(({ trait }) => trait.id === id);
  if (!asked) return null;
  const { attacker, defender, state: { battle } } = blow;
  if (metresAcross(attacker.at, defender.at) > (withinOf(asked.trait, knowledge) ?? Infinity)) return { code: "tooFar" };
  return asked.kind.refuses?.(asked.trait, { ...blow, battle, space: knowledge.space }) ?? null;
}

/** Those of a fighter's weapons that have the trait asked for; all of them with none asked for. */
export function armsAsked(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">, asked?: Trait): readonly Weapon[] {
  const arms = armsOf(state, fighter, knowledge);
  return asked ? arms.filter((weapon) => traitsWith(fighter, weapon, knowledge).some(({ trait }) => trait.id === asked.id)) : arms;
}

/** Whether any of a fighter's weapons is to be had for what they have left. */
export function mayStrike(state: TacticalState, fighter: BattleFighter, effort: Effort, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): boolean {
  return armsOf(state, fighter, knowledge).some((weapon) => isToBeHad(weapon, fighter, effort, knowledge));
}

/** Whether a blow with this weapon is to be had for what whoever has it has left. */
export function isToBeHad(weapon: Weapon, fighter: BattleFighter, { points, blows }: Effort, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): boolean {
  return blows > 0 && pointsOf(weapon, fighter, knowledge).points <= points;
}

/** The action points that the cheapest blow with any of these weapons of theirs takes a fighter. */
export function cheapest(arms: readonly Weapon[], fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): number {
  return Math.min(...arms.map((weapon) => pointsOf(weapon, fighter, knowledge).points));
}

/** Why there is no blow to be had at this enemy, or none with the trait asked for. */
export function whyNoBlow(state: TacticalState, fighter: BattleFighter, target: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "traits">, asked?: Trait): TacticalRefusal {
  if (inBothHands(state.battle, fighter)) return { code: "handsFull", fighterId: fighter.id };
  const willing = weaponsFor(state, fighter, target, knowledge, asked);
  if (willing.length > 0) return { code: "tooFewPoints", needs: cheapest(willing, fighter, knowledge) };
  const refusals = asked ? weaponsReaching(state, fighter, target, knowledge).map((weapon) => refusalOf(asked, { state, attacker: fighter, defender: target, weapon }, knowledge)) : [];
  return refusals.find((refusal) => refusal !== null) ?? { code: "tooFar" };
}
