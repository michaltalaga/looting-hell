import type { LootTaken } from "../model/loot";

export interface ReportParticipant {
  readonly warbandId: string;
  readonly warbandName: string;
  readonly rating: number;
  readonly fighterIds: readonly string[];
}

export interface TakenOut {
  readonly by: string;
  /** The injury it left them, where that is settled already, as in a battle ended by hand. Without it, it is rolled after the battle. */
  readonly injuryId?: string;
}

export interface FighterResult {
  readonly warbandId: string;
  readonly fighterId: string;
  /** How the fighter was taken out, or null if they stood to the end. */
  readonly takenOut: TakenOut | null;
}

/** Something a fighter did that may earn experience, such as a takedown. */
export interface FighterAction {
  readonly warbandId: string;
  readonly fighterId: string;
  readonly kind: string;
  readonly count: number;
}

export interface LootCarried {
  readonly warbandId: string;
  readonly items: readonly LootTaken[];
}

export interface AbilityUse {
  readonly warbandId: string;
  readonly abilityId: string;
  readonly round: number;
}

export interface BattlefieldDamage {
  readonly kind: string;
  readonly amount: number;
}

/**
 * Contract out of the battle. Complete enough that a city built later could be
 * rebuilt by replaying old reports.
 */
export interface BattleReport {
  readonly id: string;
  readonly participants: readonly ReportParticipant[];
  /** The battlefield's place in the city. Unused until the city exists. */
  readonly locationTag: string | null;
  readonly winnerWarbandId: string | null;
  readonly rounds: number;
  readonly fighters: readonly FighterResult[];
  readonly actions: readonly FighterAction[];
  readonly loot: readonly LootCarried[];
  readonly abilitiesUsed: readonly AbilityUse[];
  readonly battlefieldDamage: readonly BattlefieldDamage[];
}
