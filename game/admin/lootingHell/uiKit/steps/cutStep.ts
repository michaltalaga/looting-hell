import { shapeCoverage } from "../guide.ts";
import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { mapped, resized } from "../picture.ts";

/** Scales the drawn picture to the piece's own size and clears everything outside its outline. */
export const CUT_STEP: PieceStep = {
  id: "cut",
  async run(work) {
    const { component } = work;
    const coverage = shapeCoverage(component);
    const scaled = resized(normalOf(work), component.width, component.height);
    const cut = mapped(scaled, ([r, g, b, a], x, y) => [r, g, b, a * coverage(x, y)]);
    return withNormal(work, cut);
  },
};
