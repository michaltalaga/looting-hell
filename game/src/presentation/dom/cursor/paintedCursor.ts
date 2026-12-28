import type { CursorShape } from "../../../domain/model/cursorInPixels";
import type { KitPiece } from "../uiKit";
import type { CursorDrawing, CursorLooks, CursorPicture } from "./cursorPicture";
import { looksOf } from "./cursorPicture";

/** A cursor painted once, larger than it is ever shown: the pieces that a warband's UI kit has for it, one for each of its shapes. */
export class PaintedCursor implements CursorDrawing {
  private readonly pieces: Readonly<Record<CursorShape, KitPiece>>;

  constructor(pieces: Readonly<Record<CursorShape, KitPiece>>) {
    this.pieces = pieces;
  }

  at(pixels: number): CursorLooks {
    return looksOf((shape, isLit) => pictureOf(this.pieces[shape], isLit, pixels));
  }
}

/** A piece as it always is, or as it is over what a click does something to, where it has such a look. */
function pictureOf({ width, height, looks, tip }: KitPiece, isLit: boolean, pixels: number): CursorPicture {
  const finer = Math.max(width, height) / pixels;
  const image = (isLit ? looks.get("hover") : undefined) ?? looks.get("normal") ?? "";
  return {
    image: `image-set(url("${image}") ${finer}x)`,
    width: width / finer,
    height: height / finer,
    tip: { x: Math.round((tip?.x ?? 0) / finer), y: Math.round((tip?.y ?? 0) / finer) },
  };
}
