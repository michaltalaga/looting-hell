import type { FighterShown, ThingShown } from "../../../application/view/battle/battlePicture";
import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Point } from "../../../domain/battle/point";

/** What stands on a board, what storeys its houses have, and where small things lie there, such as what somebody has come for. */
export interface FightingGround extends Pick<BoardPicture, "obstacles" | "floors" | "stairs"> {
  readonly things?: readonly Point[];
}

/** What drawing fighters takes of the battle and its view beside themselves: who fell before whom, what lies about to be taken up, the board they are on, and which spots of it are in view. */
export interface CrowdPlace {
  readonly fallen?: readonly FighterShown[];
  readonly things?: readonly ThingShown[];
  readonly board?: FightingGround;
  readonly shows?: (at: Point) => boolean;
}

/** A board with nothing on it to fall against, or to be shot at. */
export const BARE: FightingGround = { obstacles: [], floors: [], stairs: [] };
