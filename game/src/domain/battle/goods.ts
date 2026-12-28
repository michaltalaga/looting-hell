import type { Household } from "../model/battlefield";
import type { CarriedLoot, LootDefinition } from "../model/loot";
import type { RandomSource } from "../ports/randomSource";
import { pickWeighted, rollBetween } from "../ports/randomSource";

/** A loot that can be carried out of a battle, and how much of it: one, or for a chest of coins so many of them. */
export interface Good {
  readonly loot: LootDefinition;
  readonly carried: CarriedLoot;
  readonly amount: number;
}

/** What a household has this time: so many things, each one of its goods, thrown for. */
export function goodsOf({ count, goods }: Household, loot: readonly LootDefinition[], random: RandomSource): readonly Good[] {
  return Array.from({ length: rollBetween(random, count.min, count.max) }, () => {
    const { loot: lootId, amount: range } = pickWeighted(random, goods);
    const amount = range ? rollBetween(random, range.min, range.max) : 1;
    const definition = loot.find(({ id }) => id === lootId);
    return definition?.carried ? [{ loot: definition, carried: definition.carried, amount }] : [];
  }).flat();
}
