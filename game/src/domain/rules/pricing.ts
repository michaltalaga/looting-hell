import type { AbilityDefinition } from "../model/abilities";
import type { EquipmentDefinition } from "../model/equipment";
import type { Stats } from "../model/stats";

/** A weapon somebody carries: its numbers, and what it does whoever strikes with it. */
export interface PricedWeapon {
  readonly stats: Stats;
  readonly abilities: readonly AbilityDefinition[];
}

/** What a fighter type is worth: its own numbers, each weapon it carries, and every ability it brings, its gear's included. */
export interface PricedFighter {
  readonly stats: Stats;
  readonly weapons: readonly PricedWeapon[];
  readonly abilities: readonly AbilityDefinition[];
}

/**
 * A fighter type's price, worked out from what it can do. Only a suggestion: content keeps its price as a
 * fixed number, which a designer may change by hand, and nothing works it out again on its own.
 */
export interface FighterPricing {
  price(fighter: PricedFighter): number;
}

/** The weapons among these things, as they are priced. */
export function weaponsPriced(gear: readonly EquipmentDefinition[], known: readonly AbilityDefinition[]): readonly PricedWeapon[] {
  return gear.flatMap(({ weapon, abilities = [] }) => (weapon ? [{ stats: weapon, abilities: known.filter(({ id }) => abilities.some((grant) => grant.id === id)) }] : []));
}
