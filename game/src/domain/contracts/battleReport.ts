import type { SideId } from "../battle/battleState";
import type { TacticalFact } from "../battle/tacticalEvents";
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

/** How a battle went, one fact after another from its opening on: every step, blow and fall. Whatever is to be known of it can be worked out of this later. */
export interface BattleCourse {
  /** The side of the campaign's band, whose fighters go by the same ids there. */
  readonly sideId: SideId;
  readonly events: readonly TacticalFact[];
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
  /** Whether what the warband went there for is done; not said where it was only to win, or nobody saw the battle. */
  readonly objectiveMet?: boolean;
  /** Which fighter brought home what they went there for, where that was a thing. */
  readonly broughtBy?: string;
  readonly abilitiesUsed: readonly AbilityUse[];
  readonly battlefieldDamage: readonly BattlefieldDamage[];
  /** None for a battle nobody saw, such as a quick one. */
  readonly course?: BattleCourse;
}
