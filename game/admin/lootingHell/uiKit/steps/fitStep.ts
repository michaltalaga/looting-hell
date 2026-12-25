import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { resized } from "../picture.ts";

/** Scales the piece to its component's size, whose corners and room to write the game's screens count on. */
export const FIT_STEP: PieceStep = {
  id: "fit",
  async run(work) {
    return withNormal(work, resized(normalOf(work), work.component.width, work.component.height));
  },
};
