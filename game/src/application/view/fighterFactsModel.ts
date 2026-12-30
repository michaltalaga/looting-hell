import type { AbilityModel } from "./viewModel";

/** One of a fighter's numbers, such as "2 m" of Move; `boosted` when something adds to it. */
export interface StatModel {
  readonly id: string;
  readonly label: string;
  /** What it is for, in a few words; none: its name says enough. */
  readonly about?: string;
  readonly text: string;
  readonly boosted: boolean;
}

/** A weapon somebody carries, and what it does. */
export interface WeaponModel {
  readonly equipmentId: string;
  readonly name: string;
  readonly stats: readonly StatModel[];
}

/** What a fighter brings into a battle. */
export interface FighterFactsModel {
  readonly weapons: readonly WeaponModel[];
  readonly stats: readonly StatModel[];
  readonly abilities: readonly AbilityModel[];
}
