import type { AftermathRecord } from "./aftermath";
import type { HomeState } from "./home";
import type { Warband } from "./warband";

/** Where the warband is in the loop between fights: counting the last one, at home, reading the board of missions, or choosing who goes. */
export type Phase = "aftermath" | "camp" | "board" | "muster";

export type LedgerEntryKind = "upkeep" | "wages" | "hire" | "heal" | "raise" | "grant";

export interface LedgerEntry {
  readonly kind: LedgerEntryKind;
  /** The fighter, recruit or improvement the entry is about. */
  readonly subjectId: string | null;
  /** Signed: spending is negative. */
  readonly amount: number;
}

/** Every change to the funds during one visit to the home. */
export interface Ledger {
  readonly opening: number;
  readonly entries: readonly LedgerEntry[];
}

/** The whole saved state of one warband's campaign. */
export interface CampaignState {
  readonly themeId: string;
  readonly warband: Warband;
  readonly funds: number;
  readonly home: HomeState;
  readonly phase: Phase;
  readonly ledger: Ledger;
  readonly musterSelection: readonly string[];
  /** The mission chosen for the next fight, by id; none before one is chosen (and in games saved before missions). */
  readonly missionId?: string | null;
  readonly lastAftermath: AftermathRecord | null;
  /** Missions gone on since upkeep was last charged. */
  readonly battlesSinceUpkeep: number;
}

export function openLedger(funds: number): Ledger {
  return { opening: funds, entries: [] };
}

export function addLedgerEntry(ledger: Ledger, entry: LedgerEntry): Ledger {
  return { ...ledger, entries: [...ledger.entries, entry] };
}
