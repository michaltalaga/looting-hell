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
  readonly equipment: readonly string[];
  readonly abilities: readonly AbilityGrant[];
  readonly experience: number;
  readonly advances: number;
  readonly condition: FighterCondition;
  readonly lastingInjuries: readonly string[];
}

export const READY: FighterCondition = { kind: "ready" };

export function isRecovering(fighter: Fighter): boolean {
  return fighter.condition.kind === "recovering";
}
