import type { KitPiece } from "../uiKit";
import type { CursorDrawing, CursorLooks, CursorPicture } from "./cursorPicture";

/** A cursor painted once, larger than it is ever shown: the piece that a warband's UI kit has for it. */
export class PaintedCursor implements CursorDrawing {
  private readonly piece: KitPiece;

  constructor(piece: KitPiece) {
    this.piece = piece;
  }

  at(pixels: number): CursorLooks {
    const plain = this.pictureOf("normal", pixels);
    return { plain, lit: this.piece.looks.has("hover") ? this.pictureOf("hover", pixels) : plain };
  }

  private pictureOf(look: string, pixels: number): CursorPicture {
    const { width, height, looks, tip } = this.piece;
    const finer = Math.max(width, height) / pixels;
    return {
      image: `image-set(url("${looks.get(look) ?? ""}") ${finer}x)`,
      width: width / finer,
      height: height / finer,
      tip: { x: Math.round((tip?.x ?? 0) / finer), y: Math.round((tip?.y ?? 0) / finer) },
    };
  }
}
