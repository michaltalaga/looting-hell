import { Engine } from "@babylonjs/core";
import type { AfterBattleViewMaker } from "../../afterBattle/afterBattleView";
import { bandAtGate } from "../../afterBattle/babylon/bandAtGate";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";
import type { CampSceneMaker } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampArt } from "./campArt";
import { CampStudio } from "./campStudio";
import { roadCampScene } from "./roadCampScene";

export { pixelArt, smoothArt } from "./campArt";

const webglEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { stencil: true }, true);

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(readModel: ReadModel, { camp }: CampArt): CampSceneMaker {
  return roadCampScene(webglEngine, readModel, camp);
}

/** The band before the gate of Hell once a battle is over, drawn with WebGL in this art. */
export function webglAfterBattle(readModel: ReadModel, { camp }: CampArt): AfterBattleViewMaker {
  return bandAtGate(webglEngine, readModel, camp, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
