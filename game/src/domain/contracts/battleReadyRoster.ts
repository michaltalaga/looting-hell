import type { AbilityReference } from "../model/abilities";
import type { Stats } from "../model/stats";

/** A fighter as the battle receives it: final numbers, every plain change already applied. */
export interface RosterFighter {
  readonly id: string;
  readonly name: string;
  /** The kind of fighter it is, in its warband type or among the theme's foes, which says how it looks. */
  readonly recruitId: string;
  readonly stats: Stats;
  readonly equipment: readonly string[];
  /** The injuries it carries for good, by id, which show on it; none: it is whole. What they cost it is in its numbers. */
  readonly lastingInjuries?: readonly string[];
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

/**
 * Who the warband fights, such as a mission's guards: a name, a rating to weigh them by, and each
 * fighter's final numbers. Like the roster, it carries nothing of the campaign.
 */
export interface BattleOpposition {
  readonly name: string;
  readonly rating: number;
  readonly fighters: readonly RosterFighter[];
}
