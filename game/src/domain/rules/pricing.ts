import type { AbilityDefinition } from "../model/abilities";
import type { Stats } from "../model/stats";

/** What a fighter type is worth: its own numbers, the numbers of each weapon it carries, and every ability it brings, its gear's included. */
export interface PricedFighter {
  readonly stats: Stats;
  readonly weapons: readonly Stats[];
  readonly abilities: readonly AbilityDefinition[];
}

/**
 * A fighter type's price, worked out from what it can do. Only a suggestion: content keeps its price as a
 * fixed number, which a designer may change by hand, and nothing works it out again on its own.
 */
export interface FighterPricing {
  price(fighter: PricedFighter): number;
}
