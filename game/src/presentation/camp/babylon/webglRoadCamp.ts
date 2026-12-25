import { Engine } from "@babylonjs/core";
import type { AfterBattleViewMaker } from "../../afterBattle/afterBattleView";
import { bandAtGate } from "../../afterBattle/babylon/bandAtGate";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";
import type { GateDrawing } from "../../gate/babylon/gateStage";
import { musterAtGate } from "../../muster/babylon/musterAtGate";
import type { MusterViewMaker } from "../../muster/musterView";
import type { CampSceneMaker } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampArt } from "./campArt";
import type { CampDrawingMaker } from "./campDrawing";
import { CampStudio } from "./campStudio";
import { roadCampScene } from "./roadCampScene";

export { pixelArt, smoothArt } from "./campArt";

const webglEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { stencil: true }, true);

/** Whether the player asked their machine to spare them what moves. */
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(readModel: ReadModel, { camp }: CampArt): CampSceneMaker {
  return roadCampScene({ makeEngine: webglEngine, readModel, drawn: camp, still });
}

/** What a view before the gate of Hell is drawn with. */
const gateDrawing = (readModel: ReadModel, drawn: CampDrawingMaker): GateDrawing => ({ makeEngine: webglEngine, readModel, drawn, still });

/** The band before the gate of Hell once a battle is over, drawn with WebGL in this art. */
export function webglAfterBattle(readModel: ReadModel, { camp }: CampArt): AfterBattleViewMaker {
  return bandAtGate(gateDrawing(readModel, camp));
}

/** The band before the gate of Hell while a team is picked from it, drawn with WebGL in this art. */
export function webglMuster(readModel: ReadModel, { camp }: CampArt): MusterViewMaker {
  return musterAtGate(gateDrawing(readModel, camp));
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
