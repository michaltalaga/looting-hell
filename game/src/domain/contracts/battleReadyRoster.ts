import type { AbilityReference } from "../model/abilities";
import type { Stats } from "../model/stats";

/** A fighter as the battle receives it: final numbers, every plain change already applied. */
export interface RosterFighter {
  readonly id: string;
  readonly name: string;
  readonly stats: Stats;
  readonly equipment: readonly string[];
}

/**
 * Contract into the battle. The battle never sees the home, its improvements,
 * the theme's currency or where any ability came from.
 */
export interface BattleReadyRoster {
  readonly warbandId: string;
  readonly warbandName: string;
  readonly rating: number;
  readonly fighters: readonly RosterFighter[];
  readonly abilities: readonly AbilityReference[];
}
