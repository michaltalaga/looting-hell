import type { Spot } from "../../space/spot";

/** Where a name is on a map's picture, in the picture's own points. It takes up to so much room across, and more lines if it is longer. */
export type NamePlace = Spot & { readonly wide: number };

/** Where a district is on a map's picture. */
export interface DistrictPlace {
  /** Round it, from one spot to the next: it is what the player points at. */
  readonly outline: readonly Spot[];
  /** The middle of the foot of its name. */
  readonly name: NamePlace;
}

/** Where a level is on a map's picture. */
export interface LevelPlace {
  /** The map as far as a band knows it that gets no deeper than this: all that it knows is drawn, and under that the parchment is bare. */
  readonly url: string;
  /** How far down that picture is the same as the one of the level above, right across it: from there on this level is drawn. */
  readonly begins: number;
  /** Where the first letter of its name stands. */
  readonly name: NamePlace;
  /** How far down the picture is unrolled then. */
  readonly foot: number;
  /** How thick a roll the rest of it makes then, in the same points; none for the last level. */
  readonly roll?: number;
}

/** A painted map of hell, and where its levels and their districts are on it, by their ids. Every picture of it is as wide and high. */
export interface MapPicture {
  readonly wide: number;
  readonly high: number;
  /** A picture of the parchment rolled up, as wide as it is with its ends. */
  readonly rollUrl: string;
  /** The few colours it is brought to where the game is drawn as pixel art, such as `#1c110b`. */
  readonly colours: readonly string[];
  readonly levels: Readonly<Record<string, LevelPlace>>;
  readonly districts: Readonly<Record<string, DistrictPlace>>;
}
