import type { LookChoice } from "../../application/options/gameLook";
import type { BattleFighter } from "../../domain/battle/battleState";
import type { Board } from "../../domain/battle/board";
import type { FighterLook, PartFit } from "../../domain/model/look";
import type { EngineFactory } from "./babylon/battleStage";
import type { GridStage } from "./boardStage";
import type { FighterFigure } from "./fighterFigure";

/** A fighter to be given a figure: who it is on the board, whose band it is in, and the dressed figure and the look its kind was given. */
export interface FigureOrder {
  readonly fighter: BattleFighter;
  readonly warbandTypeId: string;
  readonly figure: string | null;
  readonly look: FighterLook | null;
  /** How a part sits where it is held, or null to hold it as it is. */
  readonly fitOf: (partId: string) => PartFit | null;
}

/** A way to draw the battle on the hex board: the stage it is drawn on, and the figures its fighters are drawn with. */
export interface BoardLook extends LookChoice {
  readonly stage: (engine: ReturnType<EngineFactory>) => GridStage;
  /** How wide the squares are, in page pixels, that its whole picture is made of, so that what is drawn over the board is made of the same; none where it is smooth. */
  readonly squares?: number;
  /** The board as this look shows it, where that isn't as the battle has it: on other ground, or in another light. The same board must always give the same one. */
  readonly boardAs?: (board: Board) => Board;
  readonly figureOf: (order: FigureOrder) => FighterFigure | null;
  /** The address of a prop's model as this look draws it, for a fighter who carries it; null for one with none, and none at all where nothing is carried. */
  readonly propModel?: (propId: string) => string | null;
  /** The address of a figure's portrait, its head and shoulders as this look draws them; null for one with none, and none at all where the look has no portraits. */
  readonly portraitOf?: (figure: FighterFigure) => string | null;
  /** The address of a weapon's icon, by the weapon's id, as small as it stands on a portrait; null for one with none, such as teeth, and none at all where the look has no icons. */
  readonly weaponIconOf?: (weaponId: string) => string | null;
}
