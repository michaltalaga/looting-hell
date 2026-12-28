import type { Rgb } from "../../picture";
import type { CanvasBox } from "../pickBox";
import type { Spillage } from "../fighterFigure";

/** What a blow came to, as it is shown beside whoever it was struck at. */
export interface Blow {
  /** The wounds it dealt; none for a miss. */
  readonly wounds: number;
  /** Whether it is to stand out: a critical hit, or one that felled them. */
  readonly isHard: boolean;
  /** What comes out of them. */
  readonly spills: Spillage;
  /** Which way it went across the picture: to the right (1), or to the left (-1). */
  readonly way: 1 | -1;
  /** Which of the battle's blows it is, so that not all look alike. */
  readonly index: number;
}

/**
 * How a blow is shown, moment by moment. It is drawn round where it landed, which is 0, 0, in pixels of the page, for a
 * fighter seen as large as `DRAWN_FOR` says; whoever draws it makes it larger or smaller with them.
 */
export interface BlowPicture {
  /** How long it is seen, in seconds. */
  readonly lasts: number;
  /** All it may ever be drawn on. */
  within(blow: Blow): CanvasBox;
  /** What it says, in words. */
  says(blow: Blow): string;
  /** How large the letters are that say it. */
  letters(blow: Blow): number;
  /** The part of it that has to be in sight for it to be read. */
  reads(blow: Blow): CanvasBox;
  /** The few colours it is drawn in, which pixel art keeps to. */
  colours(blow: Blow): readonly Rgb[];
  /** How much of it is seen, from 0 to 1, as it comes and goes. */
  seen(seconds: number): number;
  /** Draws it whole, as it is this long after the blow. `font` is the one the game prints in. */
  draw(context: CanvasRenderingContext2D, blow: Blow, seconds: number, font: string): void;
}

/** How far apart a fighter's head and chest are in the picture that these are drawn for, in pixels. */
export const DRAWN_FOR = 103;
