import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { resized } from "../picture.ts";
import { EDGE_ROOM } from "./edgeStep.ts";

/** Scales the piece as it was drawn, wide or tall, to fit its component's size with its edge round it. */
export const FIT_WHOLE_STEP: PieceStep = {
  id: "fit",
  async run(work) {
    const piece = normalOf(work);
    const { width, height } = work.component;
    const scale = Math.min((width - 2 * EDGE_ROOM) / piece.width, (height - 2 * EDGE_ROOM) / piece.height);
    const side = (pixels: number) => Math.max(1, Math.round(pixels * scale));
    return withNormal(work, resized(piece, side(piece.width), side(piece.height)));
  },
};
