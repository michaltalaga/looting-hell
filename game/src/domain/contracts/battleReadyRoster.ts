import type { AbilityReference } from "../model/abilities";
import type { Stats } from "../model/stats";

/** A fighter as the battle receives it: final numbers, every plain change already applied. */
export interface RosterFighter {
  readonly id: string;
  readonly name: string;
  /** The kind of fighter it is in its warband type, which says how it looks. */
  readonly recruitId: string;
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
  /** The warband's type, whose fighters' looks the battle draws. */
  readonly warbandTypeId: string;
  readonly rating: number;
  readonly fighters: readonly RosterFighter[];
  readonly abilities: readonly AbilityReference[];
}
