/** Currency loot goes into the treasury; item loot is sold at its price when the mission ends. */
export type LootKind = "currency" | "item";

export interface LootDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: LootKind;
  /** What one of an item sells for; currency is worth itself. */
  readonly price?: number;
}

/** What so many of a loot are worth in the funds, before home effects: currency itself, an item its price. */
export function lootWorth(loot: LootDefinition, amount: number): number {
  return loot.kind === "currency" ? amount : (loot.price ?? 0) * amount;
}

/** Loot as a battle report carries it: which kind and how much. */
export interface LootTaken {
  readonly lootId: string;
  readonly amount: number;
}

/** An item kept in the warband's stash. */
export interface StashedItem {
  readonly lootId: string;
  readonly amount: number;
}
