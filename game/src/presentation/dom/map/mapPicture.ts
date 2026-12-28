import type { Spot } from "../coverings";

/** Where something is on a map's picture, in the picture's own points. */
export interface MapPlace {
  /** Round it, from one spot to the next: it is what the player points at. */
  readonly outline: readonly Spot[];
  /** Where its name is: the middle of its first line for a district, for a level where its first letter stands. It takes up to so much room across, and more lines if it is longer. */
  readonly name: Spot & { readonly wide: number };
}

/** Where a level is on a map's picture. */
export interface LevelPlace extends MapPlace {
  /** The middle of the slip of parchment that lies there while it is shut and says what opens it; none for a level that never is. */
  readonly key?: Spot;
}

/** A painted map of hell, and where its levels and their districts are on it, by their ids. */
export interface MapPicture {
  readonly url: string;
  readonly wide: number;
  readonly high: number;
  /** The few colours it is brought to where the game is drawn as pixel art, such as `#1c110b`. */
  readonly colours: readonly string[];
  readonly levels: Readonly<Record<string, LevelPlace>>;
  readonly districts: Readonly<Record<string, MapPlace>>;
}
