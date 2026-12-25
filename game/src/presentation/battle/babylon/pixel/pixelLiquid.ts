import type { LiquidKind } from "../../../../domain/model/battlefield";
import { LIQUID_LOOKS } from "../liquid/liquidLooks";
import { LIE, RUN } from "../liquid/liquidSheet";
import { alphaOf, KIND, LIGHT_GLSL, OKLAB_GLSL, SOLID_VERTEX } from "./pixelShaders";

/** A liquid's few flat colours, from its deepest to the froth on it. */
type LiquidColours = readonly [deep: string, middle: string, shallow: string, light: string, froth: string];
const COLOURS: Readonly<Record<LiquidKind, LiquidColours>> = {
  water: ["#101d22", "#192b2f", "#2a403f", "#45605b", "#93a69c"],
  "dirty-water": ["#393c2b", "#504f38", "#686347", "#8f8666", "#c6b993"],
  blood: ["#3c0608", "#5b0a0c", "#7f1511", "#a92a1e", "#d8705a"],
  pitch: ["#070609", "#0f0c11", "#1b161c", "#2f2830", "#4d434d"],
};
/** It moves in jumps, as pixel art does: so many a second. */
const JUMPS = 6;
/** It falls where its surface leans over: where its normal points up by less than this. */
const LEVEL = 0.88;

/** The attributes a liquid's mesh gives its corners. */
export const LIQUID_ATTRIBUTES = [LIE, RUN] as const;

const VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", `varying vec2 vUv;\nattribute vec4 ${LIE};\nattribute vec3 ${RUN};\nvarying vec4 vLie;\nvarying vec3 vRun;`).replace("vUv = uv;", `vUv = vec2(0.0);\n  vLie = ${LIE};\n  vRun = ${RUN};`).replace("attribute vec2 uv;\n", "");

/** The shaders of a liquid in flat tones: darker the deeper, streaks and froth drifting along it in jumps, its bank wet. */
export function pixelLiquid(kind: LiquidKind, texelsPerMetre: number): { readonly vertexSource: string; readonly fragmentSource: string } {
  const { speed, frothy } = LIQUID_LOOKS[kind];
  const [deep, middle, shallow, light, froth] = COLOURS[kind].map(glslColour);
  const fragmentSource = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vLie; varying vec3 vRun;
${OKLAB_GLSL}
${LIGHT_GLSL}
const float TEXELS = ${texelsPerMetre.toFixed(1)};
float rolled(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float hills(vec2 at) {
  vec2 cell = floor(at), in_ = fract(at);
  in_ = in_ * in_ * (3.0 - 2.0 * in_);
  return mix(mix(rolled(cell), rolled(cell + vec2(1, 0)), in_.x), mix(rolled(cell + vec2(0, 1)), rolled(cell + vec2(1, 1)), in_.x), in_.y);
}
void main() {
  vec2 texel = floor(vRun.xy * TEXELS);
  float checker = mod(texel.x + texel.y, 2.0);
  float now = floor(time * ${JUMPS.toFixed(1)}) / ${JUMPS.toFixed(1)};
  vec2 at = (texel + 0.5) / TEXELS;
  float lap = sin(now * 1.1 + hills(at * 0.9) * 9.0) * 0.03;
  float shore = vLie.x + (hills(at * 2.3) - 0.5) * 0.34 + (hills(at * 7.0) - 0.5) * 0.10 + lap;
  bool falls = vNormal.y < ${LEVEL.toFixed(2)};
  if (shore < 0.0) {
    // The wet bank: a dark rim, then every other point of one.
    if (falls || shore < -0.2 || (shore < -0.09 && checker > 0.5)) discard;
    gl_FragColor = vec4(fromLab(underNight(toLab(${deep}) * vec3(0.8, 0.6, 0.6), lampSteps(vAt, 0.0))), ${alphaOf(KIND.ground)});
    return;
  }
  // Along the way it runs, and across it: what drifts on it lies in strokes along.
  float fast = length(vLie.zw);
  vec2 way = fast > 0.02 ? vLie.zw / fast : vec2(1.0, 0.0);
  float runs = smoothstep(0.35, 0.5, fast);
  float drift = floor(now * ${speed.toFixed(2)} * (falls ? 2.4 : 1.0) * TEXELS) / TEXELS;
  vec2 turned = vec2(dot(at, way), dot(at, vec2(-way.y, way.x)));
  vec2 along = mix(at * 1.9 + hills(at * 1.3 + now * 0.12) * 1.4, vec2((turned.x - drift) * 0.85, turned.y * 3.4), runs);
  float streak = hills(along) * 0.65 + hills(along * 2.3 + 7.1) * 0.35;

  float full = 1.0 - pow(1.0 - clamp(shore / 0.9, 0.0, 1.0), 2.0);
  float depth = vLie.y * full + (streak - 0.5) * 0.34 * full;
  vec3 colour = depth > 0.44 ? ${deep} : depth > 0.26 ? ${middle} : depth > 0.085 ? ${shallow} : (checker > 0.5 ? ${shallow} : ${light});
  // Glints where a streak crests, in dashes.
  if (streak > 0.69) colour = depth > 0.26 ? ${shallow} : ${light};
  if (streak > 0.77) colour = ${light};
  // Froth: a broken line along the shore, and flecks over shallows and falls.
  float torn = hills(vec2(along.x * 3.0, along.y * 1.2) + 3.3);
  float ford = 1.0 - smoothstep(0.12, 0.3, vLie.y);
  if ((shore < 0.075 && torn > 0.42) || (torn > mix(0.98, 0.8, max(ford * runs, falls ? 1.0 : 0.0)))) colour = ${frothy < 0.3 ? light : froth};
  if (vRun.z > 0.5 && depth > 0.1) {
    // Bubbles that swell and burst.
    vec2 cell = floor(at * 2.2);
    float beat = now * 0.5 + rolled(cell) * 9.0;
    float round_ = rolled(cell + floor(beat) * 13.0);
    float age = fract(beat);
    float far = length((at * 2.2 - cell - 0.5 - (vec2(round_, fract(round_ * 7.0)) - 0.5) * 0.4) / 2.2) * TEXELS;
    float wide = 0.8 + 2.6 * age * round_;
    if (round_ > 0.35 && far < wide) colour = far > wide - 1.2 || age > 0.85 ? ${light} : ${shallow};
  }
  gl_FragColor = vec4(fromLab(underNight(toLab(colour), lampSteps(vAt, checker - 0.5))), falls ? ${alphaOf(KIND.cliff)} : ${alphaOf(KIND.ground)});
}`;
  return { vertexSource: VERTEX, fragmentSource };
}

/** A colour (`#rrggbb`) as GLSL. */
function glslColour(hex: string): string {
  const parts = [1, 3, 5].map((from) => (Number.parseInt(hex.slice(from, from + 2), 16) / 255).toFixed(4));
  return `vec3(${parts.join(", ")})`;
}
