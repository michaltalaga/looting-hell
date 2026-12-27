import { dressedFigures } from "../presentation/battle/dressedFigure";
import { firstOf, trialFiguresFor3D, trialFiguresForPixels } from "../presentation/battle/trialFigure";
import { DRESSED_MODELS, INJURY_MARKS } from "../themes/trialBattle/dressedModels";

const SMOOTH = firstOf(dressedFigures(DRESSED_MODELS.smooth, { marks: INJURY_MARKS }), trialFiguresFor3D);
/** What the figures on trial are drawn as: in ordinary 3D, in pixel art, and as an AI drew them on their models for ordinary 3D, which stand in for those not drawn yet. */
export const TRIAL_FIGURES = {
  smooth: SMOOTH,
  pixel: firstOf(dressedFigures(DRESSED_MODELS.sculpted, { marks: INJURY_MARKS }), trialFiguresForPixels),
  drawn: firstOf(dressedFigures(DRESSED_MODELS.drawn, { marks: INJURY_MARKS }), SMOOTH),
} as const;
/** One of those, by its name. */
export type FigureSet = keyof typeof TRIAL_FIGURES;
