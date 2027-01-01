import type { Death } from "./death";

export type BattleOutcome = "won" | "lost" | "draw";

export interface StatAdvance {
  readonly statId: string;
  readonly amount: number;
}

/** What happened to one of the warband's fighters, as the post-battle sequence worked it out. */
export interface FighterAftermath {
  readonly fighterId: string;
  readonly name: string;
  /** What kind of fighter they are, or were; not known in an older save. */
  readonly recruitId?: string;
  /** The leader's type, for one who had taken over from a leader before. */
  readonly leadsAs?: string;
  /** The lasting injuries they came to the battle with; not known in an older save. */
  readonly lastingInjuries?: readonly string[];
  readonly takenOutBy: string | null;
  /** The kind of foe who was brought home in their place, by mistake. */
  readonly swappedFor?: string;
  readonly injuryId: string | null;
  readonly died: boolean;
  /** How, of one who died; not said in an older save. */
  readonly death?: Death;
  readonly experienceGained: number;
  readonly advances: readonly StatAdvance[];
}

export interface LootLine {
  readonly lootId: string;
  readonly amount: number;
  /** Paid by the mission for success, rather than carried off the battlefield. */
  readonly reward?: boolean;
  /** Which fighter carried it out of the battle; nobody told, as of what a mission pays. */
  readonly by?: string;
  /** Funds gained from this line after home effects. Zero for items kept in the stash. */
  readonly funds: number;
}

export interface UnderdogBonus {
  readonly ratingGap: number;
  readonly funds: number;
  readonly experience: number;
}

/** The post-battle sequence's summary of one battle report, for the aftermath screen. */
export interface AftermathRecord {
  readonly reportId: string;
  /** The mission fought for, by id; none for a battle saved before missions. */
  readonly missionId?: string | null;
  readonly opponentName: string;
  readonly outcome: BattleOutcome;
  /** Whether what the mission was about is done; not said where nobody saw the battle, or in an older save. */
  readonly objectiveMet?: boolean;
  /** Which fighter brought home what it was about, where that was a thing. */
  readonly broughtBy?: string;
  readonly rounds: number;
  readonly locationTag: string | null;
  readonly fighters: readonly FighterAftermath[];
  readonly loot: readonly LootLine[];
  readonly underdog: UnderdogBonus | null;
  /** Whether they found the way to a deeper level of hell on it. */
  readonly foundWay?: boolean;
  /** Whom the mission was to bring home from a bed in hell; they are home if it was done. */
  readonly patient?: { readonly fighterId: string; readonly name: string };
  /** Who took over the band, its leader dead; none while its leader lives. */
  readonly newLeaderId?: string;
  /** No wages and no keep of the buildings fall due for it. */
  readonly unpaid?: boolean;
  readonly abilitiesUsed: readonly { readonly abilityId: string; readonly round: number }[];
  readonly fundsGained: number;
}

/** Whether the mission was done: the battle won, and what it was about too, if anything. */
export function isMissionDone({ outcome, objectiveMet = true }: Pick<AftermathRecord, "outcome" | "objectiveMet">): boolean {
  return outcome === "won" && objectiveMet;
}

export function updateFighterAftermath(record: AftermathRecord, fighterId: string, change: (entry: FighterAftermath) => FighterAftermath): AftermathRecord {
  return {
    ...record,
    fighters: record.fighters.map((entry) => (entry.fighterId === fighterId ? change(entry) : entry)),
  };
}
