/** A warband's mouse cursor drawn by hand in pixel art, once for each size whose pixels need another drawing. */
export interface CursorInPixels {
  /** What each letter of the drawings is painted in. */
  readonly colours: Readonly<Record<string, string>>;
  /** Rows of pixels, each a letter, or a dot where there is none. It points at things with the first pixel of its first row. */
  readonly drawings: readonly (readonly string[])[];
}
