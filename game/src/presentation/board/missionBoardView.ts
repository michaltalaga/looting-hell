import type { MissionCardModel, MissionNameModel } from "../../application/view/missionCardModel";
import type { BoardScreenModel } from "../../application/view/viewModel";
import type { Emit } from "../../application/view/intent";
import type { Corners } from "../space/perspective";
import type { Spot } from "../space/spot";
import type { Canvas, Child, Piece } from "../ui/piece";
import type { Place } from "../ui/place";

/** A sheet is this many times as high as it is wide, on the page (`parchmentBoard.css`) as on a board that stands in a scene, so that the one can take over from the other. */
export const SHEET_RATIO = 1.35;

/** Where a sheet nailed to a board that stands in a scene is seen: now, null while it isn't, and by whoever has come close to read it. */
export interface SheetSight {
  readonly now: Corners | null;
  readonly close: Corners;
}

/**
 * Where the missions are read. On `planks`, painted ones that fill the screen, while there is no camp with a board
 * standing in it; in one that has it, the player is `coming` up to that board, and once `there` the camp is seen round
 * the sheets, which follow them for a while as they are `leaving` and can't be used any more.
 */
export type Reading = "planks" | "coming" | "there" | "leaving";

/** The missions laid out to be read and taken. */
export interface LaidBoard {
  readonly piece: Piece;
  /** The part of it the sheets take, so that a board standing in a scene can be brought right behind them. */
  readonly sheets: Place;
  /** Has them look as they do where they are read now. */
  read(where: Reading): void;
  /** Gives them the keyboard. */
  takeKeys(): void;
  /**
   * Lays the sheets right over the same ones nailed to a board that stands in a scene, so that the player going up to
   * it sees one set of sheets come nearer. `way`: how much of the way is behind the player, from 0 to 1, where the
   * sheets lie in the places they are read in. Says whether they hide the scene's own.
   */
  follow(nailed: readonly SheetSight[], way: number): boolean;
  /** Has `beside` told where in the window every click beside the sheets was, but for one that only puts away what lies open. */
  onBeside(beside: (at: Spot) => void): void;
  /** To be told when the player leaves, before the page is drawn again: the sheets go back to the board from where they lie now. */
  keepPlaces(): void;
}

/** How a sheet hangs: nailed up by hand, so never quite straight nor in line with the next. */
export interface Hangs {
  /** How far it leans, in degrees, clockwise. */
  readonly tilt: number;
  /** How far it hangs below the others, as a share of its width. */
  readonly drop: number;
}

/** The sheets as one picture, side by side in columns of one width, for a board that stands in a scene. */
export interface SheetStrip {
  readonly picture: Canvas;
  /** How each hangs, in the order they are in the picture. */
  readonly hangs: readonly Hangs[];
}

/**
 * How the missions on offer look: parchments nailed to a board, for the warbands there are. A band that hears
 * of its missions another way gets a provider of its own.
 */
export interface MissionBoardView {
  /** The missions, one of them to be picked. */
  board(model: BoardScreenModel, emit: Emit): LaidBoard;
  /** What is known of one mission, but for its tale, which was read where it was taken, with the bill under it, to keep beside the band while a team is picked. */
  notice(mission: MissionCardModel, bill: Child): Piece;
  /** What came of a mission, written on the same sheet as its notice once those who went are back from it. */
  outcome(mission: MissionNameModel | null, told: Child): Piece;
  /** The same sheet with anything else written on it, under a name of its own, such as what is known of a place on the map of hell. */
  page(name: string, ...told: readonly Child[]): Piece;
  /** The same sheets as they are seen from across the camp; null where no picture can be drawn. */
  strip(missions: readonly MissionCardModel[]): Promise<SheetStrip | null>;
}

/** Where the picture on each mission's notice is, by the mission's id; a mission with none is written in words alone. */
export type MissionPictures = ReadonlyMap<string, string>;
