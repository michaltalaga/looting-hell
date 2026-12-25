import { dressedFigures } from "../presentation/battle/dressedFigure";
import { IN_HAND } from "../presentation/battle/pixelFigure";
import { firstOf, trialFiguresFor3D, trialFiguresForPixels } from "../presentation/battle/trialFigure";
import { DRESSED_MODELS, INJURY_MARKS } from "../themes/trialBattle/dressedModels";

const BY_SCRIPT = firstOf(dressedFigures(DRESSED_MODELS.pixel, { grown: IN_HAND }), trialFiguresForPixels);
/** What the figures on trial are drawn as: in ordinary 3D, in pixel art (sculpted for it, where they have been), and in pixel art made by script alone. */
export const TRIAL_FIGURES = {
  smooth: firstOf(dressedFigures(DRESSED_MODELS.smooth, { marks: INJURY_MARKS }), trialFiguresFor3D),
  pixel: firstOf(dressedFigures(DRESSED_MODELS.sculpted, { marks: INJURY_MARKS }), BY_SCRIPT),
  pixelByScript: BY_SCRIPT,
} as const;
