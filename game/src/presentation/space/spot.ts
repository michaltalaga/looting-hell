/** A spot in a picture, in the screen's own pixels from the picture's top left corner. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** A part of a picture, in the same pixels. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}
