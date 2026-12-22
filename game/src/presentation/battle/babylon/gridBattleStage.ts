import type { TacticalHighlights } from "../../../application/battle/tactics/tacticalBattle";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { GridStage } from "../boardStage";
import { BattleStage } from "./battleStage";
import { CellOverlay } from "./cellOverlay";

/** The 3D battlefield with a grid's cells drawn on its ground. */
export class GridBattleStage extends BattleStage implements GridStage {
  private readonly cells = new CellOverlay(this.scene);

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    this.cells.draw(space, highlights);
  }

  override dispose(): void {
    this.cells.dispose();
    super.dispose();
  }
}
