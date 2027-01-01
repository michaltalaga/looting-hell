/** What a battle brought, and whoever had it fought, who waits for the band to come home from it. */
export interface HaulModel {
  readonly loot: readonly LootLineModel[];
  readonly client: ClientModel | null;
  /** What the gold it comes to is called. */
  readonly currency: string;
}

/** One kind of loot brought home. */
export interface LootLineModel {
  readonly lootId: string;
  /** Whether it is coin, not things that can be told apart. */
  readonly isCoin: boolean;
  /** How many pieces of it, or how much coin. */
  readonly pieces: number;
  /** Which fighter carried it out of the battle, and whether that took both arms; nobody told of a mission's pay, or in an older save. */
  readonly by: string | null;
  readonly inBothArms: boolean;
  /** Whether it is what the mission pays. */
  readonly isPay: boolean;
  /** Whether it is what the client was brought and takes home for the band, so that it is neither paid nor sold. */
  readonly isTakenHome: boolean;
  /** Who in the camp is given it to build with, by their id among those who live there; null for whatever else there is. */
  readonly takenTo: string | null;
  readonly name: string;
  /** Where it came from and went. */
  readonly detail: string;
  /** What it brought into the coffer. */
  readonly funds: number;
  /** That in words, such as "+24". */
  readonly amount: string;
}

/** Whoever had the mission done, who waits for the band to come back from it. */
export interface ClientModel {
  /** Who they are among those who live in the camps. */
  readonly villagerId: string;
  readonly name: string;
  readonly trade: string;
  /** What is told of them until the band has come before them, and after that. */
  readonly waits: string;
  readonly verdict: string;
  /** Whether what they asked for is done. */
  readonly isServed: boolean;
  /** The thing they are handed, by its prop, and which fighter brought it, where that is known; null where there is none to hand over. */
  readonly takes: { readonly propId: string; readonly broughtBy: string | null } | null;
}
