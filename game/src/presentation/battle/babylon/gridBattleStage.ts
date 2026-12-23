import type { AbstractEngine } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../application/battle/tactics/tacticalBattle";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { GridStage } from "../boardStage";
import type { ModelUrl } from "../modelCatalogue";
import type { StageLooks } from "./battleStage";
import { BattleStage } from "./battleStage";
import type { GridLines } from "./cellOverlay";
import { CellOverlay } from "./cellOverlay";
import type { ReadModel } from "./modelLibrary";

/** How a stage with a grid looks. */
export interface GridStageLooks extends StageLooks {
  /** The lines of the grid; pale ones, for dark ground, unless given. */
  readonly lines?: GridLines;
}

/** The 3D battlefield with a grid's cells drawn on its ground. */
export class GridBattleStage extends BattleStage implements GridStage {
  private readonly cells: CellOverlay;

  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, looks: GridStageLooks) {
    super(engine, read, modelUrl, looks);
    this.cells = new CellOverlay(this.scene, looks.lines);
  }

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    this.cells.draw(space, highlights);
  }

  override dispose(): void {
    this.cells.dispose();
    super.dispose();
  }
}
