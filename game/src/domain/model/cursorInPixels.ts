/** Rows of pixels, each a letter, or a dot where there is none. */
export type PixelRows = readonly string[];

/** The shapes of a mouse cursor: its own, an arrow, and what it turns into: a hand over things that can be used or taken, and over an enemy to attack one shape for blows by hand and one for shots. */
export type CursorShape = "arrow" | "hand" | "strike" | "shoot";

/** One shape of a cursor, drawn once for each size whose pixels need another drawing. */
export interface ShapeInPixels {
  readonly drawings: readonly PixelRows[];
  /** It is laid round what it points at, so it points with its middle; without this, with the first pixel of its first row. */
  readonly isLaidRound?: true;
}

/** A warband's mouse cursor drawn by hand in pixel art. */
export interface CursorInPixels {
  /** What each letter of the drawings is painted in. */
  readonly colours: Readonly<Record<string, string>>;
  readonly shapes: Readonly<Record<CursorShape, ShapeInPixels>>;
}
