import { Engine } from "@babylonjs/core";
import type { CampSceneMaker } from "../campScene";
import { babylonCampScene } from "./babylonCampScene";
import type { ReadCampModel } from "./babylonCampScene";

/** The 3D camp drawn with WebGL, loaded only when the player switches to it. */
export function webglCampScene(readModel: ReadCampModel): CampSceneMaker {
  return babylonCampScene((canvas) => new Engine(canvas, true, { stencil: true }, true), readModel);
}
