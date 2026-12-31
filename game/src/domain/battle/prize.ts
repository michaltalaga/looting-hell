import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import type { SceneryPiece } from "./board";
import type { Point } from "./point";
import type { TacticalState } from "./tacticalState";
import { hasRivals } from "./tacticalState";

/** A thing one side has come for, by what it is called and the prop it is drawn as. */
export interface PrizeKind {
  readonly propId: string;
  /** Its name with an article, such as "the strongbox", as it stands within a sentence. */
  readonly name: string;
  /** The prop it rests on until it is taken up, such as a bed; on the ground where it doesn't say, or the board has none. */
  readonly restsOn?: string;
}

/** Where a prize lies as a battle opens: the cell it is taken up from, and what it rests on beside that; nothing: it lies on that cell. */
export interface PrizePlace {
  readonly at: Point;
  readonly on?: SceneryPiece;
}

/** What one side has come for: it lies on the board until one of theirs takes it up, and is won once it has been carried out. */
export interface Prize extends PrizeKind, PrizePlace {
  readonly sideId: SideId;
  /** The cell it is taken up from, on which it lies but where it rests on something beside that; while somebody has it, the one it was taken up from. */
  readonly at: Point;
  /** Who has it on their back; null while it lies there. */
  readonly carrierId: BattleFighterId | null;
  /** The cells it is carried out over, where its side came in. */
  readonly wayOut: readonly Point[];
  /** Whether they have got away with it, which ends the battle. */
  readonly carriedOut?: boolean;
  /** Whether it has come home from the battle, which is over: carried out, or with the field left to them. */
  readonly isHome?: boolean;
}

type Prized = Pick<BattleState, "prize">;

/** The prize where it lies, to be taken up; null where there is none, or somebody has it. */
export function lyingPrize({ prize }: Prized): Prize | null {
  return prize && prize.carrierId === null ? prize : null;
}

/** The prize that a side is still to get away with, which wins it the battle: none once that is over, or with nobody left to keep it from them, as all of the field is theirs then. */
export function prizeToGetAwayWith(state: Pick<TacticalState, "phase" | "battle">, sideId: SideId): Prize | null {
  const { prize } = state.battle;
  return prize?.sideId === sideId && hasRivals(state, sideId) ? prize : null;
}

export function hasPrize({ prize }: Prized, { id }: Pick<BattleFighter, "id">): boolean {
  return prize?.carrierId === id;
}
