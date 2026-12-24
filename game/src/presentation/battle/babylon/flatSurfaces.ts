import { Color3, StandardMaterial } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import type { LiquidKind } from "../../../domain/model/battlefield";
import { LIQUID_LOOKS } from "./liquid/liquidLooks";
import type { SurfaceName } from "./shapeBuilder";
import type { SurfaceLook } from "./surfaceLook";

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

/** Plain colours: stand-ins in flat-coloured materials, made once per scene (a glow per colour), and models as they were made. */
export class FlatSurfaces implements SurfaceLook {
  private readonly scene: Scene;
  private readonly made = new Map<string, StandardMaterial>();

  constructor(scene: Scene) {
    this.scene = scene;
  }

  material(surface: SurfaceName, glow: string | null): Material {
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

  dress(): void {
    // Models keep their own materials.
  }

  liquid(kind: LiquidKind): Material {
    const key = `liquid ${kind}`;
    let material = this.made.get(key);
    if (!material) {
      material = lit(key, this.scene);
      material.diffuseColor = Color3.FromHexString(LIQUID_LOOKS[kind].shallow);
      this.made.set(key, material);
    }
    return material;
  }

  ground(): null {
    return null;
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
