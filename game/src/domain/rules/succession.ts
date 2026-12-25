import type { StateEvent } from "../events";
import { lacking } from "../model/abilities";
import type { Fighter } from "../model/fighter";
import type { WarbandType } from "../model/warband";
import { leaderTypeOf, leads } from "../model/warband";

/** Who takes over a band whose leader is dead; null when nobody is left to. */
export interface SuccessionRule {
  heir(fighters: readonly Fighter[]): Fighter | null;
}

/**
 * A band that has lost its leader goes on under one of those left, who gets the leader's abilities beside
 * their own. It asks who leads, not who died, so a band that somehow has no leader finds one too. Null where
 * somebody leads already, or nobody is to.
 */
export function succession(rule: SuccessionRule, type: WarbandType, fighters: readonly Fighter[]): Extract<StateEvent, { type: "leaderSucceeded" }> | null {
  const leader = leaderTypeOf(type);
  if (!leader || fighters.some((fighter) => leads(type, fighter))) return null;
  const heir = rule.heir(fighters);
  return heir && { type: "leaderSucceeded", newLeaderId: heir.id, leadsAs: leader.id, abilities: lacking(heir.abilities, leader.abilities) };
}
