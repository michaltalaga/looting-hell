import { Engine } from "@babylonjs/core";
import type { AfterBattleViewMaker } from "../../afterBattle/afterBattleView";
import { bandAtGate } from "../../afterBattle/atGate/bandAtGate";
import { isAutomated } from "../../automatedBrowser";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";
import { pageView } from "../../dom/ui/pageView";
import { musterAtGate } from "../../muster/musterAtGate";
import type { MusterViewMaker } from "../../muster/musterView";
import type { CampSceneMaker } from "../campScene";
import { keepsTime, neverJumps } from "../framePace";
import type { PictureTaker, PortraitTaker } from "../keptPictures";
import type { CampDrawnWith } from "../view/roadCampScene";
import { roadCampScene } from "../view/roadCampScene";
import { babylonCamps } from "./babylonCamp";
import type { CampArt } from "./campArt";
import type { CampDrawingMaker } from "./campDrawing";
import { CampStudio } from "./campStudio";

export { drawnArt, pixelArt, smoothArt } from "./campArt";

const webglEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { stencil: true }, true);

/** What the camp, and a view before the gate of Hell, is drawn with. */
const drawnWith = (readModel: ReadModel, drawn: CampDrawingMaker): CampDrawnWith => ({
  seenIn: pageView,
  drawOn: babylonCamps({ makeEngine: webglEngine, readModel, drawn }),
  still: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  pace: (apart) => (isAutomated(window.navigator) ? keepsTime : neverJumps)(apart),
});

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(readModel: ReadModel, { camp }: CampArt): CampSceneMaker {
  return roadCampScene(drawnWith(readModel, camp));
}

/** The band before the gate of Hell once a battle is over, drawn with WebGL in this art. */
export function webglAfterBattle(readModel: ReadModel, { camp }: CampArt): AfterBattleViewMaker {
  return bandAtGate(drawnWith(readModel, camp));
}

/** The band before the gate of Hell while a team is picked from it, drawn with WebGL in this art. */
export function webglMuster(readModel: ReadModel, { camp }: CampArt): MusterViewMaker {
  return musterAtGate(drawnWith(readModel, camp));
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker & PortraitTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
