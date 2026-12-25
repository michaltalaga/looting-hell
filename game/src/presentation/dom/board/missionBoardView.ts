import type { BoardScreenModel, MissionCardModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";
import type { SheetHang } from "./sheetHang";

/** The missions laid out to be read and taken. */
export interface LaidBoard {
  readonly element: HTMLElement;
  /** The part of it the sheets take, so that a board standing in a scene can be brought right behind them. */
  readonly sheets: HTMLElement;
}

/** The sheets as one picture, side by side in columns of one width, for a board that stands in a scene. */
export interface SheetStrip {
  readonly picture: HTMLCanvasElement;
  /** How each hangs, in the order they are in the picture. */
  readonly hangs: readonly Pick<SheetHang, "tilt" | "drop">[];
}

/**
 * How the missions on offer look: parchments nailed to a board, for the warbands there are. A band that hears
 * of its missions another way gets a provider of its own.
 */
export interface MissionBoardView {
  /** The missions, one of them to be picked. */
  board(model: BoardScreenModel, emit: Emit): LaidBoard;
  /** One mission written up as it is on the board, to keep beside the band while a team is picked. */
  notice(mission: MissionCardModel): HTMLElement;
  /** The same sheets as they are seen from across the camp; null where no picture can be drawn. */
  strip(missions: readonly MissionCardModel[]): Promise<SheetStrip | null>;
}

/** Where the picture on each mission's notice is, by the mission's id; a mission with none is written in words alone. */
export type MissionPictures = ReadonlyMap<string, string>;
