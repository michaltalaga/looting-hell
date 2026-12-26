import type { AiJobs } from "../../ai/aiJobs.ts";
import type { PieceStep } from "./kitStep.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { CUT_OUT_STEP } from "./steps/cutOutStep.ts";
import { drawStep } from "./steps/drawStep.ts";
import { DYE_STEP } from "./steps/dyeStep.ts";
import { FIT_STEP } from "./steps/fitStep.ts";
import { INK_STEP } from "./steps/inkStep.ts";
import { SHADOW_STEP } from "./steps/shadowStep.ts";
import { STATES_STEP } from "./steps/statesStep.ts";

/**
 * The steps that make a piece, in order: AI draws it alone on a plain ground, it is cut out along its own
 * outline, torn or not, fitted to its size, dyed where its colour means something, given the colours to write in, its other looks and its shadow.
 * Improving the kit is changing one of them, or putting a new one in the list.
 */
export function uiKitSteps(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): readonly PieceStep[] {
  return [drawStep(ai, files, jobKey), CUT_OUT_STEP, FIT_STEP, DYE_STEP, INK_STEP, STATES_STEP, SHADOW_STEP];
}
