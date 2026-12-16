import type { Scene } from "@babylonjs/core";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { FighterFigure } from "../fighterFigure";
import type { FighterCrowd } from "./fighterCrowd";

/** Shows fighters falling as the rules felled them: only for show, it decides nothing. */
export interface FallShow {
  /**
   * Called each frame before the crowd draws the fighters: fighters felled since the last frame fall, and a new
   * board, or a fallen fighter gone from the battle, clears away what lies on the board.
   */
  update(state: BattleState, figureOf: (fighter: BattleFighter) => FighterFigure | null): void;
  /** A bomb went off here: it bursts, and fighters it felled are thrown away from it, or torn apart near its middle. */
  blast(at: Point): void;
  dispose(): void;
}

/** Makes the fall show for a stage's scene and crowd: the composition root chooses which. */
export type FallShowFactory = (scene: Scene, crowd: FighterCrowd) => FallShow;

/** No show of its own: a fallen fighter plays its death clip where it stood. */
export const deathClipsOnly: FallShowFactory = () => ({
  update() {
    // The crowd plays the death clip.
  },
  blast() {
    // Fighters it felled play their death clips too.
  },
  dispose() {
    // Nothing was made.
  },
});
