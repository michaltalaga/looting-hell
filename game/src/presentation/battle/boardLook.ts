import type { BattleFighter } from "../../domain/battle/battleState";
import type { FighterLook, PartFit } from "../../domain/model/look";
import type { EngineFactory } from "./babylon/battleStage";
import type { GridStage } from "./boardStage";
import type { FighterFigure } from "./fighterFigure";
import type { StyleChoice } from "./stylePicker";

/** A fighter to be given a figure: who it is on the board, whose band it is in, and the look its kind was given. */
export interface FigureOrder {
  readonly fighter: BattleFighter;
  readonly warbandTypeId: string;
  readonly look: FighterLook | null;
  /** How a part sits where it is held, or null to hold it as it is. */
  readonly fitOf: (partId: string) => PartFit | null;
}

/** A way to draw the battle on the hex board: the stage it is drawn on, and the figures its fighters are drawn with. */
export interface BoardLook extends StyleChoice {
  readonly stage: (engine: ReturnType<EngineFactory>) => GridStage;
  readonly figureOf: (order: FigureOrder) => FighterFigure | null;
}
