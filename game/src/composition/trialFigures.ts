import type { DressedLooks } from "../presentation/battle/dressedFigure";
import { dressedFigures } from "../presentation/battle/dressedFigure";
import { firstOf, wholeFigures } from "../presentation/battle/trialFigure";
import { bonesOf } from "../themes/lootingHell/figures";
import { DRESSED_MODELS, INJURY_MARKS } from "../themes/trialBattle/dressedModels";
import { WHOLE_FOR_3D, WHOLE_FOR_PIXELS } from "../themes/trialBattle/wholeModels";

/** What every look's models of dressed figures can do. */
const LOOKS: DressedLooks = {
  marks: INJURY_MARKS,
  armsFullMoves: (figureId) => {
    const bones = bonesOf(figureId);
    return bones && `models/moves/arms-full-${bones}.glb`;
  },
};
/** Creatures and whoever else no wardrobe dresses, as ordinary 3D and as pixel art draw them. */
export const WHOLE_FIGURES = { smooth: wholeFigures(WHOLE_FOR_3D), pixel: wholeFigures(WHOLE_FOR_PIXELS) } as const;
const SMOOTH = firstOf(dressedFigures(DRESSED_MODELS.smooth, LOOKS), WHOLE_FIGURES.smooth);
/** What the figures on trial are drawn as: in ordinary 3D, in pixel art, and as an AI drew them on their models for ordinary 3D, which stand in for those not drawn yet. */
export const TRIAL_FIGURES = {
  smooth: SMOOTH,
  pixel: firstOf(dressedFigures(DRESSED_MODELS.sculpted, LOOKS), WHOLE_FIGURES.pixel),
  drawn: firstOf(dressedFigures(DRESSED_MODELS.drawn, LOOKS), SMOOTH),
} as const;
/** One of those, by its name. */
export type FigureSet = keyof typeof TRIAL_FIGURES;
