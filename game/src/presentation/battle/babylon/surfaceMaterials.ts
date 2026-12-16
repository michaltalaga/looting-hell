import { Color3, StandardMaterial } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { SurfaceName } from "./shapeBuilder";

/** Lights one material takes into account: the sky, the moon and the lamps the board lights. */
export const MAX_LIGHTS = 8;

const COLOURS: Readonly<Record<Exclude<SurfaceName, "glow">, string>> = {
  plaster: "#8a7a64",
  timber: "#3e2c1d",
  roof: "#5a2e24",
  stone: "#625c55",
  bark: "#2b2420",
  metal: "#2e2d31",
};
const DEFAULT_GLOW = "#ffaa55";

/** The flat-coloured materials stand-ins are drawn with, made once per scene; a glow per colour. */
export class SurfaceMaterials {
  private readonly scene: Scene;
  private readonly made = new Map<string, StandardMaterial>();

  constructor(scene: Scene) {
    this.scene = scene;
  }

  get(surface: SurfaceName, glow: string | null): Material {
    const key = surface === "glow" ? `glow ${glow ?? DEFAULT_GLOW}` : surface;
    let material = this.made.get(key);
    if (!material) {
      material = lit(key, this.scene);
      if (surface === "glow") {
        material.emissiveColor = Color3.FromHexString(glow ?? DEFAULT_GLOW);
        material.disableLighting = true;
      } else material.diffuseColor = Color3.FromHexString(COLOURS[surface]);
      this.made.set(key, material);
    }
    return material;
  }
}

/** A plain material that every light on the board reaches. */
export function lit(name: string, scene: Scene): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.specularColor = Color3.Black();
  material.maxSimultaneousLights = MAX_LIGHTS;
  material.backFaceCulling = false;
  return material;
}
