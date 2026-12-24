import type { Fighter } from "../model/fighter";

/** Who takes over a band whose leader is dead; null when nobody is left to. */
export interface SuccessionRule {
  heir(fighters: readonly Fighter[]): Fighter | null;
}
