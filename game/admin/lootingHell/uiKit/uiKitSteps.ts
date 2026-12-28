import type { AiJobs } from "../../ai/aiJobs.ts";
import type { PieceStep } from "./kitStep.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { BRIGHTEN_STEP } from "./steps/brightenStep.ts";
import { CUT_OUT_STEP } from "./steps/cutOutStep.ts";
import { drawStep } from "./steps/drawStep.ts";
import { DYE_STEP } from "./steps/dyeStep.ts";
import { EDGE_STEP } from "./steps/edgeStep.ts";
import { FIT_STEP } from "./steps/fitStep.ts";
import { FIT_WHOLE_STEP } from "./steps/fitWholeStep.ts";
import { INK_STEP } from "./steps/inkStep.ts";
import { SHADOW_STEP } from "./steps/shadowStep.ts";
import { STATES_STEP } from "./steps/statesStep.ts";
import type { UiComponent } from "./uiComponents.ts";

/**
 * The steps that make a piece, in order: AI draws it alone on a plain ground, it is cut out along its own
 * outline, torn or not, fitted to its size, dyed where its colour means something, given the colours to write in, its other looks and its shadow.
 * What points at things, a cursor, is no sheet to stretch and write on: it keeps its proportions, is made light enough to be found on a dark
 * scene and gets an edge, another one over what can be clicked.
 * Improving the kit is changing one of them, or putting a new one in a list.
 */
export function uiKitSteps(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): (component: UiComponent) => readonly PieceStep[] {
  const cutOut = [drawStep(ai, files, jobKey), CUT_OUT_STEP];
  const sheet = [...cutOut, FIT_STEP, DYE_STEP, INK_STEP, STATES_STEP, SHADOW_STEP];
  const pointer = [...cutOut, FIT_WHOLE_STEP, BRIGHTEN_STEP, EDGE_STEP];
  return ({ madeOf }) => (madeOf === "pointer" ? pointer : sheet);
}
