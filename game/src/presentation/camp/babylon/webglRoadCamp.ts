import { Engine } from "@babylonjs/core";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../../battle/babylon/studioCanvas";
import type { CampSceneMaker } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampArt } from "./campArt";
import { CampStudio } from "./campStudio";
import { roadCampScene } from "./roadCampScene";

export { pixelArt, smoothArt } from "./campArt";

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(readModel: ReadModel, { camp }: CampArt): CampSceneMaker {
  return roadCampScene((canvas) => new Engine(canvas, true, { stencil: true }, true), readModel, camp);
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
