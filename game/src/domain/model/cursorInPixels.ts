/** Rows of pixels, each a letter, or a dot where there is none. */
export type PixelRows = readonly string[];

/** A warband's mouse cursor drawn by hand in pixel art, each of its two shapes once for each size whose pixels need another drawing. A shape points at things with the first pixel of its first row. */
export interface CursorInPixels {
  /** What each letter of the drawings is painted in. */
  readonly colours: Readonly<Record<string, string>>;
  readonly arrow: readonly PixelRows[];
  /** What it turns into over things that can be used or taken. */
  readonly hand: readonly PixelRows[];
}
