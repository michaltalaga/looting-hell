import type { CursorShape } from "../../../domain/model/cursorInPixels";

/** A cursor as it is shown at one size, in page pixels. */
export interface CursorPicture {
  /** Its picture, as CSS writes one. */
  readonly image: string;
  readonly width: number;
  readonly height: number;
  /** Where in it the click falls. */
  readonly tip: { readonly x: number; readonly y: number };
}

/**
 * The looks of a cursor: its own, the one it has over whatever a click does something to, the hand it turns into over a thing of the
 * game's world that somebody can use or take, and what it turns into over an enemy whom a click has struck by hand, or shot at.
 */
export type CursorLook = "plain" | "lit" | "hand" | "strike" | "shoot";
export type CursorLooks = Readonly<Record<CursorLook, CursorPicture>>;

/** A cursor that can be had in any size, `pixels` long on its longer side. */
export interface CursorDrawing {
  at(pixels: number): CursorLooks;
}

/** All looks of a cursor out of its shapes, each lit up but for the plain one. */
export function looksOf(drawn: (shape: CursorShape, isLit: boolean) => CursorPicture): CursorLooks {
  return { plain: drawn("arrow", false), lit: drawn("arrow", true), hand: drawn("hand", true), strike: drawn("strike", true), shoot: drawn("shoot", true) };
}
