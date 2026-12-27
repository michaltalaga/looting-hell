import type { AbstractEngine } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../application/battle/tactics/tacticalHighlights";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { GridStage } from "../boardStage";
import type { ModelUrl } from "../modelCatalogue";
import type { StageLooks } from "./battleStage";
import { BattleStage } from "./battleStage";
import { CellOverlay } from "./cellOverlay";
import type { ReadModel } from "./modelLibrary";

/** The 3D battlefield with a grid's cells drawn on its ground. */
export class GridBattleStage extends BattleStage implements GridStage {
  private readonly cells: CellOverlay;

  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, looks: StageLooks) {
    super(engine, read, modelUrl, looks);
    this.cells = new CellOverlay(this.scene);
  }

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    this.cells.draw(space, highlights, this.storeys);
  }

  override dispose(): void {
    this.cells.dispose();
    super.dispose();
  }
}
