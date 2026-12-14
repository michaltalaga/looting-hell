/** Currency loot goes into the treasury; item loot goes into the stash. */
export type LootKind = "currency" | "item";

export interface LootDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: LootKind;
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
