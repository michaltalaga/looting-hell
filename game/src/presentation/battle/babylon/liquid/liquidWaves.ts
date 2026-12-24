import { ProceduralTexture, Texture } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

/** How many points the picture has on a side. */
const POINTS = 512;
/** How steep a slope the picture can hold: 1 rises this many times the picture's own height over its width. */
const STEEPEST = 14;

/**
 * The surface of a liquid as a picture that repeats without a seam: in red and green how it slopes across and along,
 * 0.5 being level, in blue how high it stands, and in alpha a web of froth, lightest along its threads.
 */
const FRAGMENT = `
precision highp float;
varying vec2 vUV;
vec2 rolled(vec2 cell, float around) {
  cell = mod(cell, around);
  vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xx + p.yz) * p.zy);
}
/** Smooth hills and hollows, about -1 to 1, that repeat after so many cells. */
float hills(vec2 at, float around) {
  vec2 cell = floor(at), in_ = fract(at);
  vec2 bend = in_ * in_ * in_ * (in_ * (in_ * 6.0 - 15.0) + 10.0);
  float a = dot(rolled(cell, around) * 2.0 - 1.0, in_);
  float b = dot(rolled(cell + vec2(1, 0), around) * 2.0 - 1.0, in_ - vec2(1, 0));
  float c = dot(rolled(cell + vec2(0, 1), around) * 2.0 - 1.0, in_ - vec2(0, 1));
  float d = dot(rolled(cell + vec2(1, 1), around) * 2.0 - 1.0, in_ - vec2(1, 1));
  return mix(mix(a, b, bend.x), mix(c, d, bend.x), bend.y) * 1.4;
}
/** Waves bent by slower ones, so that they curl and gather into crests. */
float waves(vec2 uv) {
  vec2 bent = uv + 0.045 * vec2(hills(uv * 4.0 + 3.7, 4.0), hills(uv * 4.0 + 9.2, 4.0));
  float high = hills(bent * 5.0, 5.0) * 0.5;
  high += (0.32 - abs(hills(bent * 9.0 + 1.3, 9.0))) * 0.34;
  high += (0.3 - abs(hills(bent * 19.0 + 5.1, 19.0))) * 0.15;
  high += hills(bent * 41.0, 41.0) * 0.05;
  return high;
}
/** How near a point lies to the border between two cells, from 0 to 1 on it. */
float web(vec2 at, float around) {
  vec2 cell = floor(at), in_ = fract(at);
  float nearest = 8.0, next = 8.0;
  for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) {
    vec2 to = vec2(x, z);
    float far = length(to + rolled(cell + to, around) * 0.9 - in_);
    if (far < nearest) { next = nearest; nearest = far; } else if (far < next) next = far;
  }
  return 1.0 - smoothstep(0.0, 0.42, next - nearest);
}
void main() {
  const float STEP = 1.0 / ${POINTS}.0;
  float high = waves(vUV);
  vec2 slope = vec2(waves(vUV + vec2(STEP, 0.0)) - high, waves(vUV + vec2(0.0, STEP)) - high) / STEP;
  vec2 bent = vUV + 0.02 * vec2(hills(vUV * 8.0, 8.0), hills(vUV * 8.0 + 4.4, 8.0));
  float froth = max(web(bent * 9.0, 9.0), 0.75 * web(bent * 21.0 + 2.0, 21.0));
  gl_FragColor = vec4(slope / ${STEEPEST}.0 * 0.5 + 0.5, high * 0.8 + 0.5, froth);
}`;

/** Paints the picture once, on the graphics card, so nothing has to be downloaded for it. */
export function liquidWaves(scene: Scene): ProceduralTexture {
  const texture = new ProceduralTexture("liquid waves", POINTS, { fragmentSource: FRAGMENT }, scene, { generateMipMaps: true });
  texture.refreshRate = 0;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  // Asked now, it makes its shader now, while the scene's models are still on their way.
  texture.isReady();
  return texture;
}
