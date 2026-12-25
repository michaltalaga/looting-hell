import { Color3, Constants, FresnelParameters, StandardMaterial } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { SoulDress } from "./campDrawing";

/** The cold light souls are made of. */
export const SOUL_COLOUR = "#b4d2d6";
/** How bright a soul is where one looks straight at it, beside its edges, and how quickly the one goes over into the other. */
const GLOW = { middle: 0.1, edges: 1, sharp: 1.6 } as const;

/** Souls in ordinary 3D: light alone, brightest along their edges, that what is behind them is seen through. */
export function soulLight(scene: Scene): SoulDress {
  const light = new StandardMaterial("soul", scene);
  const colour = Color3.FromHexString(SOUL_COLOUR).toLinearSpace();
  light.disableLighting = true;
  light.emissiveColor = colour;
  light.emissiveFresnelParameters = new FresnelParameters({ bias: 0, power: GLOW.sharp, leftColor: Color3.White().scale(GLOW.edges), rightColor: Color3.White().scale(GLOW.middle) });
  light.alphaMode = Constants.ALPHA_ADD;
  // Only what lies nearest is seen, or its insides would shine through.
  light.needDepthPrePass = true;
  light.alpha = 0;
  return {
    body(mesh) {
      mesh.material = light;
      mesh.receiveShadows = false;
    },
    show(share) {
      light.alpha = share;
    },
  };
}
