import type { Fighter } from "../../domain/model/fighter";
import { isRecovering } from "../../domain/model/fighter";

/** A fighter, as much of them as it takes to know who is seen in their place. */
export type Seen = Pick<Fighter, "recruitId" | "swappedFor"> & Partial<Pick<Fighter, "lastingInjuries">>;

/** Whom one sees where this fighter should be: themselves, with what stays with them for good, or whoever the bearers brought home in their place. */
export function whoIsSeen({ recruitId, lastingInjuries = [], swappedFor }: Seen): { readonly recruitId: string; readonly lastingInjuries: readonly string[] } {
  return swappedFor === undefined ? { recruitId, lastingInjuries } : { recruitId: swappedFor, lastingInjuries: [] };
}

/** Whether somebody lies in the fighter's bed: they until they mend, or whoever is in it by mistake until that comes out. */
export const isInBed = (fighter: Fighter): boolean => isRecovering(fighter) || fighter.swappedFor !== undefined;
