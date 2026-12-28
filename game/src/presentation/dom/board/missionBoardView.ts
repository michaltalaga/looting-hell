import type { MissionCardModel, MissionNameModel } from "../../../application/view/missionCardModel";
import type { BoardScreenModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";
import type { SheetHang } from "./sheetHang";

/** A sheet is this many times as high as it is wide, on the page (`parchmentBoard.css`) as on a board that stands in a scene, so that the one can take over from the other. */
export const SHEET_RATIO = 1.35;

/** A point of a view, in pixels from its top left corner. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where a sheet's corners are seen, clockwise from its own top left one. */
export type Corners = readonly [Point, Point, Point, Point];

/** Where a sheet nailed to a board that stands in a scene is seen: now, null while it isn't, and by whoever has come close to read it. */
export interface SheetSight {
  readonly now: Corners | null;
  readonly close: Corners;
}

/** The missions laid out to be read and taken. */
export interface LaidBoard {
  readonly element: HTMLElement;
  /** The part of it the sheets take, so that a board standing in a scene can be brought right behind them. */
  readonly sheets: HTMLElement;
  /**
   * Lays the sheets right over the same ones nailed to a board that stands in a scene, so that the player going up to
   * it sees one set of sheets come nearer. `way`: how much of the way is behind the player, from 0 to 1, where the
   * sheets lie in the places they are read in. Says whether they hide the scene's own.
   */
  follow(nailed: readonly SheetSight[], way: number): boolean;
  /** Has `beside` told where in the window every click beside the sheets was, but for one that only puts away what lies open. */
  onBeside(beside: (at: Point) => void): void;
  /** To be told when the player leaves, before the page is drawn again: the sheets go back to the board from where they lie now. */
  keepPlaces(): void;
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
  /** What is known of one mission, but for its tale, which was read where it was taken, with the bill under it, to keep beside the band while a team is picked. */
  notice(mission: MissionCardModel, bill: HTMLElement): HTMLElement;
  /** What came of a mission, written on the same sheet as its notice once those who went are back from it. */
  outcome(mission: MissionNameModel | null, told: HTMLElement): HTMLElement;
  /** The same sheet with anything else written on it, under a name of its own, such as what is known of a place on the map of hell. */
  page(name: string, ...told: readonly (HTMLElement | null)[]): HTMLElement;
  /** The same sheets as they are seen from across the camp; null where no picture can be drawn. */
  strip(missions: readonly MissionCardModel[]): Promise<SheetStrip | null>;
}

/** Where the picture on each mission's notice is, by the mission's id; a mission with none is written in words alone. */
export type MissionPictures = ReadonlyMap<string, string>;
