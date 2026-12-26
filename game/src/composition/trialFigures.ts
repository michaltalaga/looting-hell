import { dressedFigures } from "../presentation/battle/dressedFigure";
import { IN_HAND } from "../presentation/battle/pixelFigure";
import { firstOf, trialFiguresFor3D, trialFiguresForPixels } from "../presentation/battle/trialFigure";
import { DRESSED_MODELS, INJURY_MARKS } from "../themes/trialBattle/dressedModels";

const SMOOTH = firstOf(dressedFigures(DRESSED_MODELS.smooth, { marks: INJURY_MARKS }), trialFiguresFor3D);
const BY_SCRIPT = firstOf(dressedFigures(DRESSED_MODELS.pixel, { grown: IN_HAND }), trialFiguresForPixels);
/** What the figures on trial are drawn as: in ordinary 3D, in pixel art (sculpted for it, where they have been), in pixel art made by script alone, and as an AI drew them on their models for ordinary 3D, which stand in for those not drawn yet. */
export const TRIAL_FIGURES = {
  smooth: SMOOTH,
  pixel: firstOf(dressedFigures(DRESSED_MODELS.sculpted, { marks: INJURY_MARKS }), BY_SCRIPT),
  pixelByScript: BY_SCRIPT,
  drawn: firstOf(dressedFigures(DRESSED_MODELS.drawn, { marks: INJURY_MARKS }), SMOOTH),
} as const;
