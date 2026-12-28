import type { Spot } from "../coverings";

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
  /** Where the first letter of its name stands. */
  readonly name: NamePlace;
  /** How far down the picture is unrolled for a band that gets no deeper than this. */
  readonly foot: number;
  /** How thick a roll the rest of it makes then, in the same points; none for the last level. */
  readonly roll?: number;
}

/** A painted map of hell, and where its levels and their districts are on it, by their ids. */
export interface MapPicture {
  readonly url: string;
  readonly wide: number;
  readonly high: number;
  /** The same parchment with nothing drawn on it yet, see-through where nothing ever is. */
  readonly bareUrl: string;
  /** A picture of the parchment rolled up, as wide as it is with its ends. */
  readonly rollUrl: string;
  /** The few colours it is brought to where the game is drawn as pixel art, such as `#1c110b`. */
  readonly colours: readonly string[];
  readonly levels: Readonly<Record<string, LevelPlace>>;
  readonly districts: Readonly<Record<string, DistrictPlace>>;
}
