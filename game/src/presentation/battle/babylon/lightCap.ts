import type { PBRMaterial, StandardMaterial } from "@babylonjs/core";

/** Lights a material on the board takes at once: the sky, the moon and the lamps that light it. */
export const MAX_LIGHTS = 8;

const CAP = "maxSimultaneousLights";

/**
 * Sets for good how many lights a material takes at once. Set plainly, the number doesn't last: with each model that is
 * loaded, the glTF loader raises it, on every material of the scene, to as many lights as the scene has. The shaders
 * already made for them are then all made again, while the player waits.
 */
export function takeLights(material: PBRMaterial | StandardMaterial, most: number): void {
  Reflect.deleteProperty(material, CAP);
  material[CAP] = most;
  Object.defineProperty(material, CAP, { configurable: true, get: () => most, set() {} });
}
