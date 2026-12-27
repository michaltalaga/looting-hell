import { Color3 } from "@babylonjs/core";
import type { ShaderMaterial } from "@babylonjs/core";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { INKED_VERTEX } from "../../battle/babylon/pixel/pixelShaders";
import { SHAFT_GLSL } from "./lightShaft";

const COLOUR = "#ffc47c";
/** The flat steps its light falls into, how far their edges are broken into a checker, as a share of a step, and how bright the last one is, as a share of its colour. */
export const STEPS = { count: 6, ragged: 0.13, brightest: 0.44 } as const;

export const PIXEL_SHAFT_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
uniform vec3 ownColour; uniform float across;
${SHAFT_GLSL}
void main() {
  // Each point says what the middle of its art pixel does, so that an art pixel is all of one step.
  vec2 pixel = floor(gl_FragCoord.xy / across);
  vec2 off = (pixel + 0.5) * across - gl_FragCoord.xy;
  float light = shaftAt(vUv + dFdx(vUv) * off.x + dFdy(vUv) * off.y, vInk);
  float ragged = mod(pixel.x + pixel.y, 2.0) < 0.5 ? ${STEPS.ragged.toFixed(2)} : -${STEPS.ragged.toFixed(2)};
  float bright = floor(light * ${STEPS.count.toFixed(1)} + 0.5 + ragged) / ${STEPS.count.toFixed(1)};
  if (bright <= 0.0) discard;
  gl_FragColor = vec4(ownColour, bright * ${STEPS.brightest.toFixed(2)});
}`;

/** Light in pixel art: it lightens what is behind it, in a few flat steps. */
export function pixelShaft(materials: PixelMaterials): ShaderMaterial {
  const shaft = materials.keep("light shafts", { vertexSource: INKED_VERTEX, fragmentSource: PIXEL_SHAFT_FRAGMENT }, { uniforms: ["ownColour"], adds: true });
  shaft.setColor3("ownColour", Color3.FromHexString(COLOUR));
  return shaft;
}
