import type { SheetDrawing } from "../board/sheetDrawing";
import type { MapPicture } from "./mapPicture";

/** A part of a map right across it, from one line down to another, in its picture's own points. */
export interface MapBand {
  readonly from: number;
  readonly to: number;
}

/** What has just come onto a map that lies there: the levels opened since. */
export interface NewOnMap {
  readonly picture: MapPicture;
  readonly band: MapBand;
  readonly drawing: SheetDrawing;
  /** The whole screen of the map. */
  readonly screen: HTMLElement;
  readonly sheet: HTMLElement;
  /** What of the picture is seen: all that is above the roll. */
  readonly spread: HTMLElement;
  /** What the new levels are called, written right on the parchment. */
  readonly names: readonly HTMLElement[];
  /** The strips of paper with their districts' names. */
  readonly strips: readonly HTMLElement[];
}

/** Whoever puts on a map what the band has found out, before the player's eyes. Without one it is simply there. */
export interface MapHand {
  /** Has what is likely to come next ready, so that nobody waits for it. */
  prepare(picture: MapPicture, band: MapBand): void;
  put(what: NewOnMap): void;
}
