import { Color3 } from "@babylonjs/core";
import type { ShaderMaterial } from "@babylonjs/core";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { alphaOf, KIND, NOISE_GLSL, SOLID_VERTEX } from "../../battle/babylon/pixel/pixelShaders";
import { SHAFT_COLOUR } from "./lightShaft";

/** The streaks light falls in: how many stand side by side, how many lie one over another, how many of those a streak falls in a second, and what share of them is lit in the middle at the brightest. */
const STREAKS = { across: 26, up: 30, fall: 16, lit: 0.42 } as const;

const FRAGMENT = `
varying vec2 vUv;
uniform vec3 ownColour; uniform float seen; uniform float time;
${NOISE_GLSL}
void main() {
  float column = floor(vUv.x * ${STREAKS.across.toFixed(1)});
  float across = abs(vUv.x - 0.5) * 2.0;
  float row = floor(vUv.y * ${STREAKS.up.toFixed(1)} + time * ${STREAKS.fall.toFixed(1)} + hash(vec2(column, 3.0)) * 40.0);
  float share = seen * ${STREAKS.lit.toFixed(2)} * (1.0 - across * across) * (1.0 - vUv.y * vUv.y);
  if (hash(vec2(column, row)) >= share) discard;
  gl_FragColor = vec4(ownColour, ${alphaOf(KIND.glow)});
}`;

/** A shaft of light in pixel art: streaks of it that fall, close together in its middle, none at its sides and its top. Its uniform `seen` says how much of it is there, from 0 to 1. */
export function pixelShaft(materials: PixelMaterials): ShaderMaterial {
  const shaft = materials.keep("light shaft", { vertexSource: SOLID_VERTEX, fragmentSource: FRAGMENT }, { uniforms: ["ownColour", "seen"] });
  shaft.setColor3("ownColour", Color3.FromHexString(SHAFT_COLOUR));
  return shaft;
}
