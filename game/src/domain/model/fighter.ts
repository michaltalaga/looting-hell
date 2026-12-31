import type { AbilityGrant } from "./abilities";
import type { Stats } from "./stats";

/** Ready to fight, or recovering from an injury and sitting out battles. */
export type FighterCondition =
  | { readonly kind: "ready" }
  | { readonly kind: "recovering"; readonly injuryId: string; readonly battlesToMiss: number };

export interface Fighter {
  readonly id: string;
  readonly name: string;
  readonly recruitId: string;
  readonly stats: Stats;
  /** What the fighter gained and lost themselves on top of their type's numbers, by stat; not known in an older save. */
  readonly gains?: Stats;
  readonly equipment: readonly string[];
  readonly abilities: readonly AbilityGrant[];
  readonly experience: number;
  readonly advances: number;
  /** The rule of levels they grew by (`AdvancementRule.id`); not known in a save older than its being noted. */
  readonly grownBy?: string;
  readonly condition: FighterCondition;
  readonly lastingInjuries: readonly string[];
  /** Wages the fighter was due and not paid, carried until the coffer can pay them. */
  readonly owed?: number;
  /** The leader's type, by recruit id, whose place the fighter took when the band had lost its own; they lead it and are paid as that type is. */
  readonly leadsAs?: string;
  /** Who was brought home in their place, by the kind of foe: that one lies in their bed, and they in one in hell. None for whoever is where they belong. */
  readonly swappedFor?: string;
}

/** The level a fighter is at, the first being 1. */
export const levelOf = ({ advances }: Pick<Fighter, "advances">): number => advances + 1;

export const READY: FighterCondition = { kind: "ready" };

/** What the band owes its fighters in unpaid wages. */
export function wagesOwed(fighters: readonly Fighter[]): number {
  return fighters.reduce((total, fighter) => total + (fighter.owed ?? 0), 0);
}

export function isRecovering(fighter: Fighter): boolean {
  return fighter.condition.kind === "recovering";
}
