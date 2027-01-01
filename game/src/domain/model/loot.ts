import type { PermitPart } from "./permit";

/** Currency loot goes into the treasury; item loot is sold at its price when the mission ends, unless the band keeps it. */
export type LootKind = "currency" | "item";

/** How much of whoever carries it a thing takes: it goes in the pack on their back ("pocket", as it was called when the first battles were saved), or takes both hands. */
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
  /** Whether the band keeps it for good and never sells it, as a relic that opens a way in hell. */
  readonly kept?: boolean;
  /** What it is of a permit, which it is kept for; none of anything else that is kept. */
  readonly permit?: PermitPart;
  /** Whether it is kept to build the camp with, and so is no relic either. */
  readonly forCamp?: boolean;
  /** What is told of it to whoever looks at it among what the band keeps; none for what has no story yet. */
  readonly story?: string;
  /** None: it never lies about, but is only paid out. */
  readonly carried?: CarriedLoot;
}

/** Whether a loot is a relic: kept for its own sake. */
export const isRelic = ({ kept, permit, forCamp }: LootDefinition): boolean => kept === true && permit === undefined && forCamp !== true;

/** What so many of a loot are worth in the funds, before home effects: currency itself, an item its price, and nothing what is never sold. */
export function lootWorth(loot: LootDefinition, amount: number): number {
  if (loot.kept) return 0;
  return loot.kind === "currency" ? amount : (loot.price ?? 0) * amount;
}

/** Loot as a battle report carries it: which kind and how much. */
export interface LootTaken {
  readonly lootId: string;
  readonly amount: number;
  /** Which of the warband's fighters carried it; nobody told, as of what is paid out. */
  readonly by?: string;
}

/** Something the warband keeps, and so many of it. */
export interface StashedItem {
  readonly lootId: string;
  readonly amount: number;
}
