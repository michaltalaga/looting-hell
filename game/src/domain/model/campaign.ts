import type { AftermathRecord } from "./aftermath";
import type { DrolleriesThere } from "./drollery";
import type { HomeState } from "./home";
import type { Warband } from "./warband";

/** Where the warband is in the loop between fights: counting the last one, at home, reading the board of missions or the map of hell, or choosing who goes. */
export type Phase = "aftermath" | "camp" | "board" | "map" | "muster";

/** What the funds were gained by or spent on. */
export type FundsReason = "upkeep" | "wages" | "hire" | "heal" | "raise" | "salvage" | "grant" | "loot" | "prize" | "underdog";

export interface LedgerEntry {
  readonly kind: FundsReason;
  /** The fighter, improvement or loot the entry is about. */
  readonly subjectId: string | null;
  /** Signed: spending is negative. */
  readonly amount: number;
}

/** Every change to the funds since the band last came home. */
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
  /** Missions gone on since upkeep was last charged, but for those nobody is paid for. */
  readonly battlesSinceUpkeep: number;
  /** The drolleries there are now; none in a game saved before there were any. */
  readonly drolleries?: DrolleriesThere;
  /** How many steps of its chronicle led here; none in a game saved before campaigns had one. */
  readonly steps?: number;
}

export function openLedger(funds: number): Ledger {
  return { opening: funds, entries: [] };
}

export function addLedgerEntry(ledger: Ledger, entry: LedgerEntry): Ledger {
  return { ...ledger, entries: [...ledger.entries, entry] };
}
