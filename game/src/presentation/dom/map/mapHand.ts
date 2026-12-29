import type { SheetDrawing } from "../board/sheetDrawing";
import type { Hurry } from "./hurry";
import type { MapPicture } from "./mapPicture";

/** What becomes of a map as the way to a further level is opened. */
export interface MapChange {
  /** Its picture until then, and from then on. */
  readonly was: string;
  readonly is: string;
  /** They differ only from one line right across them down to another, in their own points. */
  readonly from: number;
  readonly to: number;
}

/** What has just come onto a map that lies there: the levels opened since. */
export interface NewOnMap {
  readonly picture: MapPicture;
  readonly change: MapChange;
  readonly drawing: SheetDrawing;
  readonly sheet: HTMLElement;
  /** What its picture lies on, as large as all of it is. */
  readonly spread: HTMLElement;
  /** What the new levels are called, written right on the parchment. */
  readonly names: readonly HTMLElement[];
  /** The marks of their districts. */
  readonly marks: readonly HTMLElement[];
}

/** Something that is about to be put on a map. */
export interface Coming {
  /** Kept once nothing on the map gives away what is to come. */
  readonly isHidden: Promise<void>;
  /** Puts it there, before the player's eyes, or at once if they are in a hurry; kept once it is. */
  begin(hurry: Hurry): Promise<void>;
}

/** Whoever puts on a map what the band has found out, before the player's eyes. Without one it is simply there. */
export interface MapHand {
  /** Has what is likely to come next ready, so that nobody waits for it. */
  prepare(picture: MapPicture, change: MapChange): void;
  put(what: NewOnMap): Coming;
}
