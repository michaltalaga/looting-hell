import type { BattleFighter } from "../battleState";
import type { TacticalFact } from "../tacticalEvents";
import type { TacticalRefusal } from "../tacticalRefusal";
import type { TacticalState } from "../tacticalState";
import type { Trait } from "../trait";
import type { StrikeOdds, StrikeSituation, TacticalKnowledge } from "./tacticalRules";

/** A blow as a trait sees it: who strikes whom with what, and how the battle stands. */
export interface BlowSituation extends StrikeSituation {
  readonly state: TacticalState;
}

/**
 * What traits of one kind do in a battle, each only where it has something to say. The battle asks every trait of whoever strikes,
 * and of what they strike with, and knows none by name: a new kind is a new provider in the list the battle is given.
 */
export interface TraitKind {
  readonly id: string;
  /** The numbers that a trait of it has to say. */
  readonly numbers?: readonly string[];
  /** What whoever has it does only when told to, once a turn: such a blow in place of a plain one, or a call, which is struck at nobody. Without it, it is always at work. */
  readonly asked?: "blow" | "call";
  /** What it makes of a blow. */
  odds?(odds: StrikeOdds, trait: Trait, blow: BlowSituation): StrikeOdds;
  /** How many metres away somebody may be for it, where that is less than the weapon reaches. */
  within?(trait: Trait): number;
  /** Why it can't be struck at somebody though the weapon reaches them; null where it can. */
  refuses?(trait: Trait, blow: BlowSituation): TacticalRefusal | null;
  /** Those whom a blow strikes besides the one it is aimed at. */
  alsoStruck?(trait: Trait, blow: BlowSituation): readonly BattleFighter[];
  /** What it does to somebody whom a blow has hit, and who still stands. */
  onHit?(trait: Trait, blow: BlowSituation): readonly TacticalFact[];
  /** What a blow with these odds is worth on average besides the wounds it takes, in wounds as well: for whoever weighs one blow against another. */
  worth?(trait: Trait, odds: StrikeOdds, blow: BlowSituation, knowledge: TacticalKnowledge): number;
  /** The action points that a call takes in a fight. */
  points?(trait: Trait): number;
  /** The action points it takes to load a weapon again, which comes loaded. */
  loading?(trait: Trait): number;
  /** Up to which share of the usual distance somebody is noticed. */
  noticedWithin?(trait: Trait): number;
}
