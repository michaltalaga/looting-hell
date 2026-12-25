import { Color3 } from "@babylonjs/core";
import type { ShaderMaterial } from "@babylonjs/core";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { alphaOf, KIND, SOLID_VERTEX } from "../../battle/babylon/pixel/pixelShaders";
import { VAPOUR_COLOUR, VAPOUR_GLSL, VAPOUR_UNIFORMS } from "./vapour";

/** From how thick on the vapour is seen at all, from how thick on in its full colour, and how bright it is where it is thinner. */
const TONES = { seen: 0.27, full: 0.7, thin: 0.6 } as const;

const FRAGMENT = `
varying vec2 vUv;
uniform vec3 ownColour;
${VAPOUR_GLSL}
void main() {
  float thick = vapourAt(vUv);
  if (thick < ${TONES.seen.toFixed(2)}) discard;
  gl_FragColor = vec4(ownColour * (thick < ${TONES.full.toFixed(2)} ? ${TONES.thin.toFixed(2)} : 1.0), ${alphaOf(KIND.glow)});
}`;

/** The vapour that comes off a body in pixel art: threads of two flat tones. */
export function pixelVapour(materials: PixelMaterials): ShaderMaterial {
  const vapour = materials.keep("vapour", { vertexSource: SOLID_VERTEX, fragmentSource: FRAGMENT }, { uniforms: ["ownColour", ...VAPOUR_UNIFORMS] });
  vapour.setColor3("ownColour", Color3.FromHexString(VAPOUR_COLOUR));
  return vapour;
}
