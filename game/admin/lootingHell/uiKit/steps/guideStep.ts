import { GROUND, guidePicture } from "../guide.ts";
import { withNormal } from "../kitStep.ts";
import { framedIn } from "../picture.ts";
import type { PieceStep } from "../kitStep.ts";
import type { UiComponent } from "../uiComponents.ts";

/** The longer side of the picture AI draws: its models work best at about a million pixels. */
const AI_LONG_SIDE = 1024;
/** AI pictures' sides are a multiple of this many pixels. */
const AI_SIDE_STEP = 32;
/**
 * The white ground left around the piece, as a share of the picture's shorter side: a band that
 * touches the picture's edges is read as the background, not as the piece's border.
 */
const MARGIN_SHARE = 0.08;

/** The size AI draws a piece at: its own shape, the longer side 1024 pixels. */
export function aiSize(component: UiComponent): { readonly width: number; readonly height: number } {
  const scale = AI_LONG_SIDE / Math.max(component.width, component.height);
  const side = (pixels: number) => Math.max(AI_SIDE_STEP, Math.round((pixels * scale) / AI_SIDE_STEP) * AI_SIDE_STEP);
  return { width: side(component.width), height: side(component.height) };
}

/** Draws the piece's layout guide from the component alone, at the size AI draws it, on a white ground with a margin all round. */
export const GUIDE_STEP: PieceStep = {
  id: "guide",
  async run(work) {
    const { width, height } = aiSize(work.component);
    const margin = Math.round(Math.min(width, height) * MARGIN_SHARE);
    return withNormal(work, framedIn(guidePicture(work.component, width - 2 * margin, height - 2 * margin), margin, GROUND));
  },
};
