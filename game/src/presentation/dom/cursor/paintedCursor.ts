import type { KitPiece } from "../uiKit";
import type { CursorDrawing, CursorLooks, CursorPicture } from "./cursorPicture";

/** A cursor painted once, larger than it is ever shown: the pieces that a warband's UI kit has for it, an arrow and a hand. */
export class PaintedCursor implements CursorDrawing {
  private readonly arrow: KitPiece;
  private readonly hand: KitPiece;

  constructor(arrow: KitPiece, hand: KitPiece) {
    this.arrow = arrow;
    this.hand = hand;
  }

  at(pixels: number): CursorLooks {
    return { plain: pictureOf(this.arrow, "normal", pixels), lit: litPictureOf(this.arrow, pixels), hand: litPictureOf(this.hand, pixels) };
  }
}

/** A piece as it is over what a click does something to, or as it always is where it has no such look. */
const litPictureOf = (piece: KitPiece, pixels: number): CursorPicture => pictureOf(piece, piece.looks.has("hover") ? "hover" : "normal", pixels);

function pictureOf({ width, height, looks, tip }: KitPiece, look: string, pixels: number): CursorPicture {
  const finer = Math.max(width, height) / pixels;
  return {
    image: `image-set(url("${looks.get(look) ?? ""}") ${finer}x)`,
    width: width / finer,
    height: height / finer,
    tip: { x: Math.round((tip?.x ?? 0) / finer), y: Math.round((tip?.y ?? 0) / finer) },
  };
}
