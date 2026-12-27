import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { lightness, mapped, pixelAt } from "../picture.ts";
import type { Picture, Rgba } from "../picture.ts";

/** How light the piece is at least on average, 0 to 255: the scenes it is seen over are nearly all dark. */
const SEEN = 122;
/** Its light and dark are drawn this much further apart, as it is seen no larger than a fingernail. */
const CONTRAST = 1.12;

/** Makes a dark piece light enough to be found at once on a dark scene, each colour in the same measure. */
export const BRIGHTEN_STEP: PieceStep = {
  id: "brighten",
  async run(work) {
    const piece = normalOf(work);
    const usual = usualLightness(piece);
    const brighter = Math.max(1, SEEN / usual);
    const channel = (value: number) => Math.min(255, Math.max(0, usual * brighter + (value * brighter - usual * brighter) * CONTRAST));
    return withNormal(work, mapped(piece, ([r, g, b, alpha]): Rgba => [channel(r), channel(g), channel(b), alpha]));
  },
};

/** How light the piece is on average, its clear parts left out. */
function usualLightness(piece: Picture): number {
  let [sum, solid] = [0, 0];
  for (let y = 0; y < piece.height; y += 1) {
    for (let x = 0; x < piece.width; x += 1) {
      const colour = pixelAt(piece, x, y);
      sum += lightness(colour) * colour[3];
      solid += colour[3];
    }
  }
  return Math.max(1, sum / Math.max(1, solid));
}
