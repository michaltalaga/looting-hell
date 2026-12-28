import type { Box, Spot } from "../../space/spot";
import type { Drawn } from "../../ui/piece";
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

/** What a blow came to as it is drawn over the board. */
export interface DrawnBlow {
  /** How long it is seen, in seconds. */
  readonly lasts: number;
  /** What of it has to be in sight for it to be read, round where it landed. */
  readonly reads: Box;
  /** Draws it as it is this long after it landed, which was at this spot of the picture. */
  draw(seconds: number, at: Spot): void;
  /** Takes it away. */
  take(): void;
}

/** Who was hit, as they are seen: how far apart their head and chest are in the picture, in pixels. */
export interface HitSeen {
  readonly id: string;
  readonly headToChest: number;
}

/** Draws what blows come to over a board. How that looks, moment by moment, is up to whatever draws the interface, which is a provider of it. */
export interface BlowDrawings {
  /** What they are drawn on, for the screen to lay over the board. */
  readonly sheet: Drawn;
  /** Draws in squares this wide from now on, in the screen's pixels, or smoothly for none. */
  drawIn(squares: number | undefined): void;
  begin(blow: Blow, hit: HitSeen): DrawnBlow;
}
