/** Reads the colours a picture is mostly made of, such as a palette from concept art. The browser reads them from a canvas; tests give their own. */
export interface PictureColours {
  /** The picture's commonest colours, at most this many, as `#rrggbb`. */
  coloursOf(url: string, count: number): Promise<readonly string[]>;
}
