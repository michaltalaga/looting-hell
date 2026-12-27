import type { FootPoolLook } from "../footPools";
import type { PixelMaterials } from "./pixelMaterials";
import { INKED_VERTEX } from "./pixelShaders";

/** The rings of a light, from its middle out: how far each reaches, as a share of the whole, and how bright it is, as a share of its colour. */
const RINGS = [
  [0.42, 0.36],
  [0.7, 0.22],
  [1, 0.1],
] as const;

/** Adds its colour to the ground in a few flat rings, and leaves alone what the ground says it is. */
const POOL_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
void main() {
  float out_ = length(vUv * 2.0 - 1.0);
  float bright = ${RINGS.map(([reach, bright]) => `out_ < ${reach.toFixed(2)} ? ${bright.toFixed(2)} : `).join("")}0.0;
  if (bright == 0.0) discard;
  gl_FragColor = vec4(vInk, bright);
}`;

/** The light at fighters' feet in flat rings. */
export function ringedPools(materials: PixelMaterials): FootPoolLook {
  const material = materials.keep("foot light", { vertexSource: INKED_VERTEX, fragmentSource: POOL_FRAGMENT }, { adds: true });
  return { material, reach: { full: 1.2, out: 0.65 }, brightest: 1, lift: 0.02 };
}
