import { Engine } from "@babylonjs/core";
import { SURFACE_TEXTURES, TEXTURE_FOLDER, textureFile } from "../../battle/babylon/surfaceTextures";
import type { CampSceneMaker } from "../campScene";
import { babylonCampScene } from "./babylonCampScene";
import type { ReadCampModel } from "./babylonCampScene";
import type { GroundTextures } from "./campGround";

/** The camp's ground is the battlefield's trodden earth. */
const EARTH: GroundTextures = {
  colour: `${TEXTURE_FOLDER}/${textureFile("earth", "albedo")}`,
  bumps: `${TEXTURE_FOLDER}/${textureFile("earth", "normal")}`,
  metres: SURFACE_TEXTURES.earth.metres,
};

/** The 3D camp drawn with WebGL, loaded only when the player switches to it. */
export function webglCampScene(readModel: ReadCampModel): CampSceneMaker {
  return babylonCampScene((canvas) => new Engine(canvas, true, { stencil: true }, true), readModel, EARTH);
}
