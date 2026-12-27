/** A cursor as it is shown at one size, in page pixels. */
export interface CursorPicture {
  /** Its picture, as CSS writes one. */
  readonly image: string;
  readonly width: number;
  readonly height: number;
  /** Where in it the click falls. */
  readonly tip: { readonly x: number; readonly y: number };
}

/** The two looks of a cursor: its own, and the one it has over whatever a click does something to. */
export interface CursorLooks {
  readonly plain: CursorPicture;
  readonly lit: CursorPicture;
}

/** A cursor that can be had in any size, `pixels` long on its longer side. */
export interface CursorDrawing {
  at(pixels: number): CursorLooks;
}
