import type { LootDefinition } from "./loot";
import type { Warband } from "./warband";
import { keeps } from "./warband";

/** Something that a band is asked for a permit for. What the permit is made of, such as its seal, is loot that names it, won one by one and kept. */
export interface PermitDefinition {
  readonly id: string;
  /** What it is called where it is asked for. */
  readonly name: string;
  /** What the notice at the gate of Hell says of it, for as long as one hangs there. */
  readonly notice: PermitNotice;
}

/** That a permit is needed, as it is nailed up for all to read. */
export interface PermitNotice {
  readonly heading: string;
  readonly text: string;
  /** The drollery it is a part of, by id: it hangs only while there is any of that. */
  readonly drollery?: string;
}

/** What a loot is of a permit. */
export interface PermitPart {
  /** Which one, by id. */
  readonly id: string;
  /** What it is there, as the notice lists it. */
  readonly as: string;
}

/** All that a permit is made of, in the order of the content. */
export function partsOf(permitId: string, loot: readonly LootDefinition[]): readonly LootDefinition[] {
  return loot.filter(({ permit }) => permit?.id === permitId);
}

/** Whether a band has all of a permit. */
export function hasPermit(permitId: string, loot: readonly LootDefinition[], warband: Pick<Warband, "stash">): boolean {
  const parts = partsOf(permitId, loot);
  return parts.length > 0 && parts.every(({ id }) => keeps(warband, id));
}
