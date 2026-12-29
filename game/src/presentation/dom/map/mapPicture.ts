import type { Spot } from "../../space/spot";

/** Where a name is on a map's picture, in the picture's own points. It takes up to so much room across, and more lines if it is longer. */
export type NamePlace = Spot & { readonly wide: number };

/** Where a district is on a map's picture. */
export interface DistrictPlace {
  /** Round it, from one spot to the next: it is what the player points at. */
  readonly outline: readonly Spot[];
  /** The middle of its mark. */
  readonly mark: Spot;
}

/** Where a level is on a map's picture. */
export interface LevelPlace {
  /** The map as far as a band knows it that gets no deeper than this: all that it knows is drawn, and under that the parchment is bare. */
  readonly url: string;
  /** How far down that picture is the same as the one of the level above, right across it: from there on this level is drawn. */
  readonly begins: number;
  /** Where the first letter of its name stands. */
  readonly name: NamePlace;
  /** How far down the parchment lies open then: to where it is folded, or to its end. */
  readonly foot: number;
  /** The rest of it, folded up over that; none for the last level. */
  readonly fold?: SealedFold;
}

/** What of a map is folded up, and the seal that holds it. */
export interface SealedFold {
  /** How far down the parchment its free edge lies. */
  readonly top: number;
  readonly seal: Seal;
}

/** A seal of red wax, as it is once the band knows what breaks it. */
export interface Seal {
  readonly url: string;
  /** What it is stamped with, in pixel art: rows of its pixels, `#` for what stands out of the wax and `o` for a line cut into that. */
  readonly sign: readonly string[];
}

/** A painted map of hell, and where its levels and their districts are on it, by their ids. Every picture of it is as wide and high. */
export interface MapPicture {
  readonly wide: number;
  readonly high: number;
  /** The wax that holds what is folded: how large a seal is, how much of it lies over the free edge on the sheet itself, and a picture of one so black with soot that nobody can tell what it is stamped with. */
  readonly wax: { readonly size: number; readonly over: number; readonly sootyUrl: string };
  /** The few colours it is brought to where the game is drawn as pixel art, such as `#1c110b`. */
  readonly colours: readonly string[];
  readonly levels: Readonly<Record<string, LevelPlace>>;
  readonly districts: Readonly<Record<string, DistrictPlace>>;
}
