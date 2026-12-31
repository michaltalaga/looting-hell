import type { ClientTag } from "./clientTag";
import type { PriceTag } from "./priceTag";

/** Part of one kind of loot: how much of all of that kind it is, from 0 to 1, and what it is worth. */
export interface LootPart {
  readonly lootId: string;
  readonly share: number;
  readonly funds: number;
  /** Whether it is coin in nothing, which is seen only as it is poured; carried out in a chest, it is that chest. */
  readonly isCoin: boolean;
}

/** One thing the band carried out, which it sells. */
export interface Find extends LootPart {
  /** Who carried it out; null where that isn't known. */
  readonly by: string | null;
  /** Whether that took both arms; if not, it was in their pack. */
  readonly inArms: boolean;
  /** What it fetches, read over it as it is sold. */
  readonly price: PriceTag;
}

/** One kind of loot that whoever had the mission done pays with. */
export interface Payment extends LootPart {
  /** How many pieces of it there are to see; coin is seen as handfuls instead. */
  readonly pieces: number;
}

/** Whoever had the mission done, who waits for the band. */
export interface ClientSeen {
  readonly villagerId: string;
  /** What the player reads over them. */
  readonly tag: ClientTag;
  /** Whether what they asked for is done, as they hear: then they pay with whatever there is to pay with. */
  readonly isServed: boolean;
  /** What they asked for, and who has it, if it was brought. */
  readonly takes: { readonly propId: string; readonly broughtBy: string | null } | null;
  readonly pays: readonly Payment[];
}

/** What a band brings home but for a relic, which has a home of its own there, and who waits for it there. */
export interface Haul {
  readonly finds: readonly Find[];
  readonly client: ClientSeen | null;
}

/** Somebody's hand opens, and lets go of what was in it: whose, and when, in seconds. */
export interface Throw {
  readonly by: string;
  readonly at: number;
}

/** One of the finds leaves somebody's hands, or both their arms. */
export interface Thrown extends Throw {
  readonly find: number;
  readonly fromArms: boolean;
}
