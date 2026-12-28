import { Engine } from "@babylonjs/core";
import type { AfterBattleViewMaker } from "../../afterBattle/afterBattleView";
import { bandAtGate } from "../../afterBattle/atGate/bandAtGate";
import { isAutomated } from "../../automatedBrowser";
import type { ModelSource, ReadModel } from "../../battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";
import { musterAtGate } from "../../muster/musterAtGate";
import type { MusterViewMaker } from "../../muster/musterView";
import type { CampSceneMaker } from "../campScene";
import { keepsTime, neverJumps } from "../framePace";
import type { PictureTaker, PortraitTaker, WeaponIconTaker } from "../keptPictures";
import type { CampDrawnWith } from "../view/roadCampScene";
import { roadCampScene } from "../view/roadCampScene";
import { babylonCamps } from "./babylonCamp";
import type { CampArt } from "./campArt";
import type { CampDrawingMaker } from "./campDrawing";
import { CampStudio } from "./campStudio";

export { drawnArt, pixelArt, smoothArt } from "./campArt";

const webglEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { stencil: true }, true);

/** What the camp, and a view before the gate of Hell, is drawn with. */
const drawnWith = (models: ModelSource, drawn: CampDrawingMaker): CampDrawnWith => ({
  drawOn: babylonCamps({ makeEngine: webglEngine, models, drawn }),
  still: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  pace: (apart) => (isAutomated(window.navigator) ? keepsTime : neverJumps)(apart),
});

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(models: ModelSource, { camp }: CampArt): CampSceneMaker {
  return roadCampScene(drawnWith(models, camp));
}

/** The band before the gate of Hell once a battle is over, drawn with WebGL in this art. */
export function webglAfterBattle(models: ModelSource, { camp }: CampArt): AfterBattleViewMaker {
  return bandAtGate(drawnWith(models, camp));
}

/** The band before the gate of Hell while a team is picked from it, drawn with WebGL in this art. */
export function webglMuster(models: ModelSource, { camp }: CampArt): MusterViewMaker {
  return musterAtGate(drawnWith(models, camp));
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker & PortraitTaker & WeaponIconTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
