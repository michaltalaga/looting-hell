import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import type { Point } from "./point";

/** A thing one side has come for, by what it is called and the prop it is drawn as. */
export interface PrizeKind {
  readonly propId: string;
  /** Its name with an article, such as "the strongbox", as it stands within a sentence. */
  readonly name: string;
}

/** What one side has come for: it lies on the board until one of theirs takes it up, and is won once it has been carried out. */
export interface Prize extends PrizeKind {
  readonly sideId: SideId;
  /** The cell it lies on; while somebody has it, the one it was taken up from. */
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

export function hasPrize({ prize }: Prized, { id }: Pick<BattleFighter, "id">): boolean {
  return prize?.carrierId === id;
}
