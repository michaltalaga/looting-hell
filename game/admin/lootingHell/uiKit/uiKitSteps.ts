import type { AiJobs } from "../../ai/aiJobs.ts";
import type { PieceStep } from "./kitStep.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { CUT_STEP } from "./steps/cutStep.ts";
import { FIND_STEP } from "./steps/findStep.ts";
import { GUIDE_STEP } from "./steps/guideStep.ts";
import { RECOLOUR_STEP } from "./steps/recolourStep.ts";
import { redrawStep } from "./steps/redrawStep.ts";
import { SEAMLESS_STEP } from "./steps/seamlessStep.ts";
import { STATES_STEP } from "./steps/statesStep.ts";

/**
 * The steps that make a piece, in order: the layout guide, AI's redraw of it in the theme's style, the
 * piece found in the drawing, the cut to its size and outline, edges that repeat, the theme's colours, and the other looks.
 * Improving the kit is changing one of them, or putting a new one in the list.
 */
export function uiKitSteps(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): readonly PieceStep[] {
  return [GUIDE_STEP, redrawStep(ai, files, jobKey), FIND_STEP, CUT_STEP, SEAMLESS_STEP, RECOLOUR_STEP, STATES_STEP];
}
