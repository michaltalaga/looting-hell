import type { AbstractEngine, Camera } from "@babylonjs/core";
import type { Spot } from "../../space/vector3";
import { Vector3 } from "../../space/vector3";
import type { FarTest } from "../crowd/fighterCrowd";

/** A fighter's height, in metres, for how tall it looks on the screen. */
const FIGHTER_HEIGHT = 1.8;
/** Fighters shown shorter than this, in pixels drawn, wear their bodies' simple copies: at that size the two look alike. */
export const FAR_BELOW_PIXELS = 200;

/** How tall a fighter standing here looks through this camera, in pixels drawn. */
export function screenHeight(camera: Camera, engine: AbstractEngine, at: Spot): number {
  const distance = Vector3.Distance(camera.globalPosition, new Vector3(at.x, at.y + FIGHTER_HEIGHT / 2, at.z));
  return (FIGHTER_HEIGHT * engine.getRenderHeight()) / (2 * distance * Math.tan(camera.fov / 2));
}

/** A fighter is far when it looks shorter on the screen than the simple copy's detail can tell apart. */
export function farBySize(camera: Camera, engine: AbstractEngine): FarTest {
  return (at) => screenHeight(camera, engine, at) < FAR_BELOW_PIXELS;
}
