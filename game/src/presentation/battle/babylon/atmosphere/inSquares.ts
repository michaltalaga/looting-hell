import { Effect, PostProcess, Texture } from "@babylonjs/core";
import type { Camera } from "@babylonjs/core";

const SHADER = "inSquares";
/** Between darkest and brightest a square has one of this many shades, and this share of the step between two is spread in a fixed weave, as few-coloured games did. */
const SHADES = 32;
const WOVEN = 0.35;
/** How much a square stands out from those beside it, so that small things, such as faces, stay sharp. */
const CRISP = 0.6;
/** Whatever is brighter than this is brought down to this share of what it is over it: glare has no shades left to show. */
const GLARE = { from: 0.72, left: 0.6 } as const;

const FRAGMENT = `
precision highp float;
uniform sampler2D textureSampler;
uniform vec2 picture;
uniform float square;
const mat4 WEAVE = mat4(0.0, 12.0, 3.0, 15.0, 8.0, 4.0, 11.0, 7.0, 2.0, 14.0, 1.0, 13.0, 10.0, 6.0, 9.0, 5.0);
vec4 meanOf(vec2 cell) {
  vec2 middle = (cell + 0.5) * square, quarter = vec2(square * 0.25, -square * 0.25);
  return 0.25 * (texture2D(textureSampler, (middle + quarter.xx) / picture) + texture2D(textureSampler, (middle + quarter.xy) / picture)
    + texture2D(textureSampler, (middle + quarter.yx) / picture) + texture2D(textureSampler, (middle + quarter.yy) / picture));
}
void main() {
  vec2 cell = floor(gl_FragCoord.xy / square);
  vec4 own = meanOf(cell);
  vec4 right = meanOf(cell + vec2(1.0, 0.0)), left = meanOf(cell - vec2(1.0, 0.0)), above = meanOf(cell + vec2(0.0, 1.0)), below = meanOf(cell - vec2(0.0, 1.0));
  vec4 beside = 0.25 * (right + left + above + below);
  vec3 c = own.rgb / max(own.a, 0.01);
  // Darker than all beside it, as a line is, but never brighter, or a pale rim would run round whatever is dark.
  vec3 brightest = max(max(max(right.rgb, left.rgb), max(above.rgb, below.rgb)), c);
  c = clamp(c + (c - beside.rgb / max(beside.a, 0.01)) * ${CRISP.toFixed(2)} * step(0.99, beside.a), vec3(0.0), brightest);
  float bright = max(max(c.r, c.g), max(c.b, 0.001));
  float shown = bright > ${GLARE.from.toFixed(2)} ? ${GLARE.from.toFixed(2)} + (bright - ${GLARE.from.toFixed(2)}) * ${GLARE.left.toFixed(2)} : bright;
  vec2 at = mod(cell, 4.0);
  float woven = (WEAVE[int(at.x)][int(at.y)] + 0.5) / 16.0 - 0.5;
  shown = floor(shown * ${SHADES.toFixed(1)} + woven * ${WOVEN.toFixed(2)} + 0.5) / ${SHADES.toFixed(1)};
  gl_FragColor = vec4(c / bright * shown, own.a < 0.5 ? 0.0 : 1.0);
}`;

/**
 * Draws a camera's finished picture in squares, each this many page pixels wide, of few shades: ordinary 3D then looks like the
 * games of the 1990s that were made of pictures of 3D figures. Must be asked for after whatever else changes the whole picture. Returns what to dispose.
 */
export function inSquares(camera: Camera, pagePixels: number): { dispose(): void } {
  Effect.ShadersStore[`${SHADER}FragmentShader`] = FRAGMENT;
  const pass = new PostProcess(SHADER, SHADER, { uniforms: ["picture", "square"], size: 1, camera, samplingMode: Texture.BILINEAR_SAMPLINGMODE });
  pass.onApply = (effect) => {
    effect.setFloat2("picture", pass.width, pass.height);
    effect.setFloat("square", Math.max(1, Math.round(pagePixels / camera.getEngine().getHardwareScalingLevel())));
  };
  return { dispose: () => pass.dispose(camera) };
}
