import { Engine } from "@babylonjs/core";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import type { CampSceneMaker } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import { CampStudio } from "./campStudio";
import { roadCampScene } from "./roadCampScene";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";

/** The 3D camp drawn with WebGL, loaded only when the player looks at it. */
export function webglRoadCamp(readModel: ReadModel): CampSceneMaker {
  return roadCampScene((canvas) => new Engine(canvas, true, { stencil: true }, true), readModel);
}

/** Pictures of the camp's models taken with WebGL, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel): PictureTaker {
  return new CampStudio(webglStudioCanvas, readModel);
}
