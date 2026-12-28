/** Currency loot goes into the treasury; item loot is sold at its price when the mission ends. */
export type LootKind = "currency" | "item";

/** How much of whoever carries it a thing takes: it goes in a pocket, or takes both hands. */
export type Bulk = "pocket" | "hands";

/** How a loot lies about in a battle and is carried out of it. */
export interface CarriedLoot {
  readonly bulk: Bulk;
  /** The prop it is drawn as there. */
  readonly prop: string;
  /** What it is called there, with an article, as it stands within a sentence. */
  readonly name: string;
}

export interface LootDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: LootKind;
  /** What one of an item sells for; currency is worth itself. */
  readonly price?: number;
  /** None: it never lies about, but is only paid out. */
  readonly carried?: CarriedLoot;
}

/** What so many of a loot are worth in the funds, before home effects: currency itself, an item its price. */
export function lootWorth(loot: LootDefinition, amount: number): number {
  return loot.kind === "currency" ? amount : (loot.price ?? 0) * amount;
}

/** Loot as a battle report carries it: which kind and how much. */
export interface LootTaken {
  readonly lootId: string;
  readonly amount: number;
  /** Which of the warband's fighters carried it; nobody told, as of what is paid out. */
  readonly by?: string;
}

/** An item kept in the warband's stash. */
export interface StashedItem {
  readonly lootId: string;
  readonly amount: number;
}
