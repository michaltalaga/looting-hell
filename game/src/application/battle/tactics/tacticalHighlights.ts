import type { BoardHighlights } from "../../view/battle/boardHighlights";
import type { Aim } from "./fighterMoves";

/** What is lit up for the player, and the enemies in sight the one acting may strike, with what comes of the dice for each. */
export interface TacticalHighlights extends BoardHighlights {
  readonly aims: readonly Aim[];
}
