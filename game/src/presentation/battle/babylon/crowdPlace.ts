import type { BattleState } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import type { Point } from "../../../domain/battle/point";

/** What stands on a board and what storeys its houses have. */
export type FightingGround = Pick<Board, "obstacles" | "floors" | "stairs">;

/** What drawing fighters takes of the battle and its view beside themselves: who fell before whom, the board they are on, and which spots of it are in view. */
export interface CrowdPlace {
  readonly fallen?: BattleState["fallen"];
  readonly board?: FightingGround;
  readonly shows?: (at: Point) => boolean;
}

/** A board with nothing on it to fall against, or to be shot at. */
export const BARE: FightingGround = { obstacles: [], floors: [], stairs: [] };
